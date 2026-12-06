package org.bon3.portal;

import java.util.HashMap;
import java.util.Map;
import org.keycloak.authentication.AuthenticationProcessor;
import org.keycloak.events.EventBuilder;
import org.keycloak.events.EventType;
import org.keycloak.models.*;
import org.keycloak.protocol.oidc.OIDCLoginProtocol;
import org.keycloak.protocol.oidc.TokenManager;
import org.keycloak.services.Urls;
import org.keycloak.services.managers.AuthenticationManager;
import org.keycloak.services.managers.AuthenticationSessionManager;
import org.keycloak.services.managers.BruteForceProtector;
import static org.bon3.portal.PortalErrors.failure;

final class PortalTokens {
    static Object afterOtp(KeycloakSession session, RealmAccounts accounts, UserModel user,
                           String project, Challenges challenges, Map<String, String> verified) {
        var realm = accounts.realm;
        var client = accounts.client;
        var context = session.getContext();
        var sessions = new AuthenticationSessionManager(session);
        var auth = sessions.createAuthenticationSession(realm, false).createAuthenticationSession(client);
        var event = new EventBuilder(realm, session, context.getConnection()).event(EventType.LOGIN).client(client).user(user);
        auth.setAuthenticatedUser(user);
        auth.setProtocol(OIDCLoginProtocol.LOGIN_PROTOCOL);
        auth.setAction(AuthenticatedClientSessionModel.Action.AUTHENTICATE.name());
        auth.setClientNote(OIDCLoginProtocol.ISSUER, Urls.realmIssuer(context.getUri().getBaseUri(), realm.getName()));
        auth.setClientNote(OIDCLoginProtocol.SCOPE_PARAM, "openid");
        auth.setUserSessionNote(RealmAccounts.PROJECT, project);
        var processor = new AuthenticationProcessor().setAuthenticationSession(auth).setConnection(context.getConnection())
                .setRealm(realm).setSession(session).setEventBuilder(event).setUriInfo(context.getUri()).setRequest(context.getHttpRequest());
        AuthenticationManager.setClientScopesInSession(session, auth);
        processor.evaluateRequiredActionTriggers();
        var pending = new java.util.HashSet<>(user.getRequiredActionsStream().toList());
        pending.addAll(auth.getRequiredActions());
        if (!pending.isEmpty()) {
            sessions.removeAuthenticationSession(realm, auth, false);
            if (pending.equals(java.util.Set.of(UserModel.RequiredAction.UPDATE_PASSWORD.name()))) {
                return Map.of("password_change_required", true, "expires_in", 300,
                        "password_change_token", challenges.ticket("first", verified));
            }
            throw failure(403, "required_action_pending");
        }
        var scopes = processor.attachSession();
        var userSession = processor.getUserSession();
        var tokens = new TokenManager().responseBuilder(realm, client, event, session, userSession, scopes)
                .generateAccessToken().generateRefreshToken().generateIDToken().generateAccessTokenHash().build();
        if (realm.isBruteForceProtected()) session.getProvider(BruteForceProtector.class).successfulLogin(
                realm, user, context.getConnection(), context.getUri(), java.util.Set.of("password", "otp"));
        event.session(userSession).success();
        var response = new HashMap<String, Object>();
        response.put("access_token", tokens.getToken());
        response.put("refresh_token", tokens.getRefreshToken());
        response.put("expires_in", tokens.getExpiresIn());
        response.put("refresh_expires_in", tokens.getRefreshExpiresIn());
        response.put("token_type", tokens.getTokenType());
        response.put("id_token", tokens.getIdToken());
        response.put("scope", tokens.getScope());
        response.put("phone", user.getFirstAttribute(RealmAccounts.PHONE));
        response.put("subject", RealmAccounts.subject(user));
        return response;
    }
    private PortalTokens() {}
}
