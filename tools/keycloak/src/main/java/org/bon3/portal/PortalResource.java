package org.bon3.portal;

import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;
import java.util.HashMap;
import java.util.Map;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.UserModel;
import static org.bon3.portal.PortalErrors.*;

@Provider
@Consumes(MediaType.APPLICATION_JSON)
@Produces(MediaType.APPLICATION_JSON)
public final class PortalResource {
    private final KeycloakSession session;
    private final RealmAccounts accounts;
    private final Challenges challenges;

    PortalResource(KeycloakSession session) {
        this.session = session;
        this.accounts = new RealmAccounts(session);
        this.challenges = new Challenges(session.singleUseObjects(), accounts.realm.getId(), accounts.client.getId(),
                accounts.client.getSecret(), SmsDelivery::send);
    }

    @POST @Path("auth/login")
    public Response login(Map<String, String> body) {
        String project = requestedProject(body);
        var user = session.users().getUserByUsername(accounts.realm, username(body));
        if (!accounts.member(user, project) || !"true".equals(user.getFirstAttribute(RealmAccounts.VERIFIED)))
            throw failure(401, "invalid_credentials");
        accounts.checkPassword(user, field(body, "password", 256));
        String phone = phone(user.getFirstAttribute(RealmAccounts.PHONE));
        return data(challenges.start("login", phone, Map.of("project", project, "user", user.getId(),
                "version", accounts.credentialVersion(user)), true));
    }

    @POST @Path("auth/verify")
    public Response verify(Map<String, String> body) {
        var state = verified("login", body);
        var user = accounts.known(state);
        checkVersion(state, user);
        return data(PortalTokens.afterOtp(session, accounts, user, state.get("project"), challenges, state));
    }

    @POST @Path("auth/resend")
    public Response resendLogin(Map<String, String> body) { return resend("login", body); }

    @POST @Path("auth/register")
    public Response register(Map<String, String> body) {
        requireRegistration();
        String project = requestedProject(body);
        String username = username(body);
        accounts.authorize(project, "registration");
        String phone = phone(field(body, "mobile", 16));
        String national = national(body);
        String password = field(body, "password", 128);
        if (!password.equals(field(body, "password_confirmation", 128))) throw failure(400, "invalid_password");
        Map<String, String> state = new HashMap<>(accounts.passwordHash(username, password));
        state.put("project", project);
        state.put("username", username);
        state.put("national", national);
        if (body.containsKey("referral_code")) state.put("referral", field(body, "referral_code", 128));
        boolean available = session.users().getUserByUsername(accounts.realm, username) == null && !accounts.hasPhone(project, phone);
        return data(challenges.start("register", phone, state, available));
    }

    @POST @Path("auth/register/verify")
    public Response registerVerify(Map<String, String> body) {
        requireRegistration();
        var state = verified("register", body);
        accounts.authorize(state.get("project"), "registration");
        challenges.reservePhone(state.get("project"), state.get("phone"));
        accounts.register(state);
        return Response.noContent().build();
    }

    @POST @Path("auth/register/resend")
    public Response registerResend(Map<String, String> body) { requireRegistration(); return resend("register", body); }

    @POST @Path("auth/password/forgot")
    public Response forgotPassword(Map<String, String> body) {
        requireRecovery();
        String project = requestedProject(body);
        accounts.authorize(project, "recovery");
        String phone = phone(field(body, "phone", 16));
        var user = accounts.byPhone(project, phone);
        String national = national(body);
        return startRecovery("recovery", phone, project, user != null && national.equals(user.getFirstAttribute(RealmAccounts.NATIONAL)) ? user : null);
    }

    @POST @Path("auth/password/forgot/verify")
    public Response forgotVerify(Map<String, String> body) {
        requireRecovery();
        var state = verified("recovery", body);
        accounts.authorize(state.get("project"), "recovery");
        var user = accounts.known(state);
        checkVersion(state, user);
        return data(Map.of("expires_in", 300, "reset_token", challenges.ticket("reset", state)));
    }

    @POST @Path("auth/password/forgot/resend")
    public Response forgotResend(Map<String, String> body) { requireRecovery(); return resend("recovery", body); }

    @POST @Path("auth/password/forgot/reset")
    public Response reset(Map<String, String> body) { requireRecovery(); return passwordWithTicket("reset", "reset_token", body); }

    @POST @Path("auth/password/first")
    public Response first(Map<String, String> body) { return passwordWithTicket("first", "password_change_token", body); }

    @POST @Path("auth/username/forgot")
    public Response forgotUsername(Map<String, String> body) {
        requireRename();
        String project = requestedProject(body);
        accounts.authorize(project, "rename");
        String phone = phone(field(body, "phone", 16));
        return startRecovery("rename", phone, project, accounts.byPhone(project, phone));
    }

    @POST @Path("auth/username/forgot/verify")
    public Response rename(Map<String, String> body) {
        requireRename();
        var state = verified("rename", body);
        accounts.authorize(state.get("project"), "rename");
        var user = accounts.known(state);
        checkVersion(state, user);
        String name = username(body);
        var existing = session.users().getUserByUsername(accounts.realm, name);
        if (existing != null && !existing.getId().equals(user.getId())) throw failure(409, "username_taken");
        user.setUsername(name);
        accounts.revoke(user);
        return Response.noContent().build();
    }

    @GET @Path("me")
    public Response profile(@HeaderParam("X-Bon3-Access-Token") String token) { return data(accounts.profile(accounts.bearer(token))); }

    @GET @Path("authz/catalog")
    public Response catalog(@QueryParam("project") String project) {
        String prefix = accounts.project(project) + "/";
        var roles = accounts.client.getRolesStream().map(role -> role.getName()).filter(name -> name.startsWith(prefix))
                .map(name -> name.substring(prefix.length())).sorted().toList();
        return data(RealmAccounts.permissions(roles));
    }

    @POST @Path("me/check-credentials")
    public Response credentials(@HeaderParam("X-Bon3-Access-Token") String token, Map<String, String> body) {
        var user = accounts.bearer(token).user();
        if (!user.getUsername().equalsIgnoreCase(username(body))) throw failure(401, "invalid_credentials");
        accounts.checkPassword(user, field(body, "password", 256));
        return Response.noContent().build();
    }

    @POST @Path("me/change-password")
    public Response change(@HeaderParam("X-Bon3-Access-Token") String token, Map<String, String> body) {
        var user = accounts.bearer(token).user();
        accounts.checkPassword(user, field(body, "old_password", 256));
        String password = field(body, "new_password", 128);
        if (!password.equals(field(body, "new_password_confirmation", 128))) throw failure(400, "invalid_password");
        accounts.setPassword(user, password);
        return Response.noContent().build();
    }

    private Response startRecovery(String kind, String phone, String project, UserModel user) {
        var state = new HashMap<String, String>();
        state.put("project", project);
        if (user != null) {
            state.put("user", user.getId());
            state.put("version", accounts.credentialVersion(user));
        }
        return data(challenges.start(kind, phone, state, user != null));
    }

    private Response passwordWithTicket(String kind, String key, Map<String, String> body) {
        String password = field(body, "password", 128);
        var state = challenges.take(kind, field(body, key, 128));
        if ("reset".equals(kind)) accounts.authorize(state.get("project"), "recovery");
        var user = accounts.known(state);
        checkVersion(state, user);
        accounts.setPassword(user, password);
        return Response.noContent().build();
    }

    private void checkVersion(Map<String, String> state, UserModel user) {
        if (!accounts.credentialVersion(user).equals(state.get("version"))) throw failure(401, "challenge_expired");
    }

    private Response resend(String kind, Map<String, String> body) {
        challenges.resend(kind, field(body, "challenge_id", 128), project -> {
            if ("register".equals(kind)) accounts.authorize(project, "registration");
            else if ("recovery".equals(kind)) accounts.authorize(project, "recovery");
            else accounts.project(project);
        });
        return Response.noContent().build();
    }

    private Map<String, String> verified(String kind, Map<String, String> body) {
        return challenges.verify(kind, field(body, "challenge_id", 128), field(body, "otp", 5));
    }
    private void requireRegistration() { if (!accounts.realm.isRegistrationAllowed()) throw failure(403, "registration_disabled"); }
    private void requireRecovery() { if (!accounts.realm.isResetPasswordAllowed()) throw failure(403, "recovery_disabled"); }
    private void requireRename() { if (!accounts.realm.isEditUsernameAllowed()) throw failure(403, "rename_disabled"); }
    private String requestedProject(Map<String, String> body) { return accounts.project(field(body, "project", 128)); }
    private static String username(Map<String, String> body) {
        String value = field(body, "username", 128);
        if (!value.matches("[A-Za-z0-9._@-]{3,128}")) throw failure(400, "invalid_username");
        return value;
    }
    private static String national(Map<String, String> body) {
        String value = field(body, "national_code", 10);
        if (!value.matches("[0-9]{10}") || value.chars().distinct().count() == 1) throw failure(400, "invalid_national_code");
        int sum = 0;
        for (int i = 0; i < 9; i++) sum += (value.charAt(i) - '0') * (10 - i);
        int mod = sum % 11;
        if ((mod < 2 ? mod : 11 - mod) != value.charAt(9) - '0') throw failure(400, "invalid_national_code");
        return value;
    }
    private static String phone(String value) {
        if (value == null || !value.matches("09[0-9]{9}")) throw failure(400, "invalid_phone");
        return value;
    }
}
