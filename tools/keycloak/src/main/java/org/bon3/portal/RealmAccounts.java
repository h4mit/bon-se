package org.bon3.portal;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.keycloak.credential.CredentialProvider;
import org.keycloak.credential.CredentialModel;
import org.keycloak.credential.PasswordCredentialProvider;
import org.keycloak.credential.PasswordCredentialProviderFactory;
import org.keycloak.credential.hash.PasswordHashProvider;
import org.keycloak.events.EventBuilder;
import org.keycloak.events.EventType;
import org.keycloak.models.*;
import org.keycloak.models.credential.PasswordCredentialModel;
import org.keycloak.models.utils.RoleUtils;
import org.keycloak.policy.PasswordPolicyManagerProvider;
import org.keycloak.protocol.oidc.utils.AuthorizeClientUtil;
import org.keycloak.services.managers.AppAuthManager;
import org.keycloak.services.managers.AuthenticationManager.AuthResult;
import org.keycloak.services.managers.BruteForceProtector;
import static org.bon3.portal.PortalErrors.failure;

final class RealmAccounts {
    static final String PROJECT = "bon3.project";
    static final String PHONE = "phone_number";
    static final String VERIFIED = "phone_number_verified";
    static final String NATIONAL = "bon3.national_code";
    private final KeycloakSession session;
    final RealmModel realm;
    final ClientModel client;

    RealmAccounts(KeycloakSession session) {
        this.session = session;
        this.realm = session.getContext().getRealm();
        if (!realm.isEnabled() || ("http".equals(session.getContext().getUri().getBaseUri().getScheme())
                && realm.getSslRequired().isRequired(session.getContext().getConnection()))) throw failure(403, "access_denied");
        var event = new EventBuilder(realm, session, session.getContext().getConnection()).event(EventType.CLIENT_LOGIN);
        client = AuthorizeClientUtil.authorizeClient(session, event, null).getClient();
        if (client.isPublicClient() || client.isBearerOnly() || client.isConsentRequired()
                || client.isDirectAccessGrantsEnabled() || client.isStandardFlowEnabled() || client.isImplicitFlowEnabled()
                || client.isServiceAccountsEnabled() || !"client-secret".equals(client.getClientAuthenticatorType())
                || !"true".equals(client.getAttribute("bon3.portal"))) throw failure(403, "client_forbidden");
    }

    String project(String value) {
        if (value == null || !value.matches("[A-Za-z0-9._-]{1,128}") || !allows("bon3.projects", value))
            throw failure(403, "project_forbidden");
        return value;
    }

    void authorize(String project, String capability) {
        if (!allows("bon3." + capability + "-projects", project(project))) throw failure(403, "project_forbidden");
    }

    private boolean allows(String attribute, String value) {
        String allowed = client.getAttribute(attribute);
        return allowed != null && Arrays.stream(allowed.split(",")).map(String::trim).anyMatch(value::equals);
    }

    boolean member(UserModel user, String project) {
        return user != null && user.isEnabled() && user.getServiceAccountClientLink() == null
                && user.getAttributeStream(PROJECT).anyMatch(project::equals);
    }

    UserModel byPhone(String project, String phone) {
        try (var matches = session.users().searchForUserByUserAttributeStream(realm, PHONE, phone)) {
            List<UserModel> users = matches.filter(user -> member(user, project))
                    .filter(user -> "true".equals(user.getFirstAttribute(VERIFIED))).limit(2).toList();
            return users.size() == 1 ? users.getFirst() : null;
        }
    }

    boolean hasPhone(String project, String phone) {
        try (var matches = session.users().searchForUserByUserAttributeStream(realm, PHONE, phone)) {
            return matches.anyMatch(user -> user.getAttributeStream(PROJECT).anyMatch(project::equals));
        }
    }

    UserModel known(Map<String, String> state) {
        var user = session.users().getUserById(realm, state.get("user"));
        if (!member(user, project(state.get("project"))) || !state.get("phone").equals(user.getFirstAttribute(PHONE))
                || !"true".equals(user.getFirstAttribute(VERIFIED)) || locked(user)) throw failure(401, "invalid_credentials");
        return user;
    }

    void checkPassword(UserModel user, String password) {
        if (user == null || !user.isEnabled() || locked(user)) throw failure(401, "invalid_credentials");
        if (!user.credentialManager().isValid(UserCredentialModel.password(password))) {
            if (realm.isBruteForceProtected()) protector().failedLogin(realm, user, session.getContext().getConnection(),
                    session.getContext().getUri(), Set.of("password"));
            throw failure(401, "invalid_credentials");
        }
    }

    String credentialVersion(UserModel user) {
        var credential = passwordProvider().getPassword(realm, user);
        if (credential == null) throw failure(401, "invalid_credentials");
        return credential.getId() + ":" + credential.getCreatedDate();
    }

    Map<String, String> passwordHash(String username, String password) {
        if (session.getProvider(PasswordPolicyManagerProvider.class).validate(username, password) != null)
            throw failure(400, "invalid_password");
        var policy = realm.getPasswordPolicy();
        String algorithm = policy.getHashAlgorithm();
        var hasher = algorithm == null ? session.getProvider(PasswordHashProvider.class)
                : session.getProvider(PasswordHashProvider.class, algorithm);
        if (hasher == null) throw failure(503, "password_provider_unavailable");
        var hash = hasher.encodedCredential(password, policy.getHashIterations());
        return Map.of("credential", hash.getCredentialData(), "secret", hash.getSecretData());
    }

    void register(Map<String, String> state) {
        String username = state.get("username");
        if (session.users().getUserByUsername(realm, username) != null || hasPhone(state.get("project"), state.get("phone")))
            throw failure(409, "account_exists");
        var user = session.users().addUser(realm, username);
        user.setSingleAttribute(PROJECT, state.get("project"));
        user.setSingleAttribute(PHONE, state.get("phone"));
        user.setSingleAttribute(VERIFIED, "true");
        user.setSingleAttribute(NATIONAL, state.get("national"));
        user.setSingleAttribute("bon3.kyc_level", "registered");
        if (state.containsKey("referral")) user.setSingleAttribute("bon3.referral_code", state.get("referral"));
        CredentialModel credential = new CredentialModel();
        credential.setType(PasswordCredentialModel.TYPE);
        credential.setSecretData(state.get("secret"));
        credential.setCredentialData(state.get("credential"));
        credential.setCreatedDate(System.currentTimeMillis());
        passwordProvider().createCredential(realm, user, PasswordCredentialModel.createFromCredentialModel(credential));
        user.setEnabled(true);
    }

    void setPassword(UserModel user, String password) {
        if (session.getProvider(PasswordPolicyManagerProvider.class).validate(realm, user, password) != null)
            throw failure(400, "invalid_password");
        if (!user.credentialManager().updateCredential(UserCredentialModel.password(password)))
            throw failure(400, "invalid_password");
        user.removeRequiredAction(UserModel.RequiredAction.UPDATE_PASSWORD);
        revoke(user);
    }

    void revoke(UserModel user) {
        session.users().setNotBeforeForUser(realm, user, Math.toIntExact(org.keycloak.common.util.Time.currentTimeSeconds()));
        session.sessions().removeUserSessions(realm, user);
        try (var offline = session.sessions().getOfflineUserSessionsStream(realm, user)) {
            offline.toList().forEach(item -> session.sessions().removeOfflineUserSession(realm, item));
        }
    }

    AuthResult bearer(String encoded) {
        if (encoded == null || encoded.length() > 65536) throw failure(401, "invalid_token");
        var auth = new AppAuthManager.BearerTokenAuthenticator(session).setTokenString(encoded).authenticate();
        if (auth == null || auth.session() == null || !client.getClientId().equals(auth.token().getIssuedFor())
                || !member(auth.user(), project(auth.session().getNote(PROJECT)))) throw failure(401, "invalid_token");
        return auth;
    }

    List<String> roles(UserModel user, String project) {
        String prefix = project + "/";
        return RoleUtils.getDeepUserRoleMappings(user).stream().filter(role -> client.getId().equals(role.getContainerId()))
                .map(RoleModel::getName).filter(name -> name.startsWith(prefix)).map(name -> name.substring(prefix.length()))
                .sorted().toList();
    }

    Map<String, Object> profile(AuthResult auth) {
        UserModel user = auth.user();
        String project = auth.session().getNote(PROJECT);
        var roles = roles(user, project);
        Map<String, Object> profile = new HashMap<>();
        profile.put("subject", subject(user));
        profile.put("username", user.getUsername());
        profile.put("phone", user.getFirstAttribute(PHONE));
        profile.put("roles", roles);
        profile.put("permissions", permissions(roles));
        profile.put("groups", user.getGroupsStream().filter(group -> group.getAttributeStream(PROJECT).anyMatch(project::equals))
                .map(GroupModel::getName).sorted().toList());
        String level = user.getFirstAttribute("bon3.kyc_level");
        if ("registered".equals(level) || "verified".equals(level)) profile.put("kyc_level", level);
        String hasAccount = user.getFirstAttribute("bon3.has_account");
        if ("true".equals(hasAccount) || "false".equals(hasAccount))
            profile.put("attributes", Map.of("has_account", Boolean.valueOf(hasAccount)));
        if (user.getEmail() != null) profile.put("email", user.getEmail());
        if (user.getFirstName() != null) profile.put("display_name",
                (user.getFirstName() + " " + (user.getLastName() == null ? "" : user.getLastName())).trim());
        return profile;
    }

    static Map<String, Map<String, List<String>>> permissions(List<String> roles) {
        Map<String, Map<String, List<String>>> result = new HashMap<>();
        for (String role : roles) {
            String[] parts = role.split(":", -1);
            if (parts.length == 3 && ("page".equals(parts[0]) || "widget".equals(parts[0]))
                    && parts[1].matches("[\\p{L}\\p{N}._-]{1,128}") && parts[2].matches("[\\p{L}\\p{N}._-]{1,64}"))
                result.computeIfAbsent(parts[0], key -> new HashMap<>())
                        .computeIfAbsent(parts[1], key -> new java.util.ArrayList<>()).add(parts[2]);
        }
        return result;
    }

    static String subject(UserModel user) {
        String legacy = user.getFirstAttribute("bon3.legacy_subject");
        return legacy != null && !legacy.isBlank() ? legacy : user.getId();
    }

    private boolean locked(UserModel user) {
        return realm.isBruteForceProtected() && (protector().isPermanentlyLockedOut(session, realm, user)
                || protector().isTemporarilyDisabled(session, realm, user));
    }

    private BruteForceProtector protector() { return session.getProvider(BruteForceProtector.class); }
    private PasswordCredentialProvider passwordProvider() {
        return (PasswordCredentialProvider) session.getProvider(CredentialProvider.class, PasswordCredentialProviderFactory.PROVIDER_ID);
    }
}
