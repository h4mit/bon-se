package org.bon3.portal;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.keycloak.models.SingleUseObjectProvider;
import static org.bon3.portal.PortalErrors.failure;

final class Challenges {
    interface Delivery { void send(String phone, String code); }
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int LIFETIME = 120;
    private final SingleUseObjectProvider cache;
    private final String prefix;
    private final byte[] secret;
    private final Delivery delivery;

    Challenges(SingleUseObjectProvider cache, String realmId, String clientId, String secret, Delivery delivery) {
        this.cache = cache;
        this.prefix = "bon3:" + realmId + ":" + clientId + ":";
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
        this.delivery = delivery;
    }

    Map<String, Object> start(String kind, String phone, Map<String, String> context, boolean deliver) {
        String id = randomId();
        long now = now();
        Map<String, String> state = new HashMap<>(context);
        state.put("phone", phone);
        state.put("attempts", "5");
        state.put("until", Long.toString(now + LIFETIME));
        state.put("deliver", Boolean.toString(deliver));
        dispatch(id, state);
        store(kind, id, state);
        return Map.of("challenge_id", id, "expires_in", LIFETIME, "otp_length", 5, "resend_after", 30);
    }

    void resend(String kind, String id, java.util.function.Consumer<String> authorizeProject) {
        Map<String, String> state = take(kind, id);
        try {
            authorizeProject.accept(state.get("project"));
            dispatch(id, state);
        } finally {
            store(kind, id, state);
        }
    }

    Map<String, String> verify(String kind, String id, String code) {
        Map<String, String> state = take(kind, id);
        String expected = state.get("digest");
        if (!code.matches("[0-9]{5}") || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.US_ASCII),
                sign(id + ":" + code).getBytes(StandardCharsets.US_ASCII)) || !Boolean.parseBoolean(state.get("deliver"))) {
            int remaining = Integer.parseInt(state.get("attempts")) - 1;
            if (remaining > 0) {
                state.put("attempts", Integer.toString(remaining));
                store(kind, id, state);
            }
            throw failure(401, "invalid_otp");
        }
        return state;
    }

    String ticket(String kind, Map<String, String> context) {
        String id = randomId();
        Map<String, String> state = new HashMap<>(context);
        state.put("until", Long.toString(now() + 300));
        store(kind, id, state);
        return id;
    }

    // The realm user store enforces unique usernames. Also serialize registration
    // verification per phone across nodes, including the short database commit window.
    void reservePhone(String project, String phone) {
        if (!cache.putIfAbsent(prefix + "register-phone:" + sign(project + ":" + phone), LIFETIME))
            throw failure(409, "registration_in_progress");
    }

    Map<String, String> take(String kind, String id) {
        var state = id != null && id.matches("[A-Za-z0-9_-]{43}") ? cache.remove(prefix + kind + ":" + id) : null;
        if (state == null || Long.parseLong(state.get("until")) <= now()) throw failure(401, "challenge_expired");
        return new HashMap<>(state);
    }

    private void store(String kind, String id, Map<String, String> state) {
        long ttl = Long.parseLong(state.get("until")) - now();
        if (ttl > 0) cache.put(prefix + kind + ":" + id, ttl, state);
    }

    private void dispatch(String id, Map<String, String> state) {
        String phone = state.get("phone");
        String rateKey = prefix + "sms:" + sign(phone);
        if (!cache.putIfAbsent(rateKey + ":cooldown", 30)) throw failure(429, "rate_limited");
        // Five delivery attempts per number per ten-minute window, shared by all flows.
        boolean allowed = false;
        for (int slot = 0; slot < 5 && !allowed; slot++)
            allowed = cache.putIfAbsent(rateKey + ":" + (now() / 600) + ":" + slot, 600);
        if (!allowed) throw failure(429, "rate_limited");
        String code = String.format(Locale.ROOT, "%05d", RANDOM.nextInt(100_000));
        if (Boolean.parseBoolean(state.get("deliver"))) delivery.send(phone, code);
        state.put("digest", sign(id + ":" + code));
    }

    private String sign(String value) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(mac.doFinal(value.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private static String randomId() {
        byte[] random = new byte[32];
        RANDOM.nextBytes(random);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(random);
    }

    private static long now() { return Instant.now().getEpochSecond(); }
}
