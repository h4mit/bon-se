package org.bon3.portal;

import jakarta.ws.rs.WebApplicationException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.keycloak.models.SingleUseObjectProvider;
import static org.junit.jupiter.api.Assertions.*;

class ChallengesTest {
    private final Cache cache = new Cache();
    private final AtomicReference<String> delivered = new AtomicReference<>();
    private final Challenges challenges = new Challenges(cache, "realm", "client", "test-only-secret",
            (phone, code) -> delivered.set(code));

    @Test void onlyOneConcurrentVerificationCanConsumeTheSameOtp() {
        var start = challenges.start("login", "09120000001", Map.of("user", "alice"), true);
        String id = start.get("challenge_id").toString();
        String code = delivered.get();
        assertTrue(code.matches("[0-9]{5}"));
        assertFalse(cache.entries.values().stream().anyMatch(state -> state.containsValue(code)));
        AtomicInteger accepted = new AtomicInteger();
        IntStream.range(0, 16).parallel().forEach(i -> {
            try {
                assertEquals("alice", challenges.verify("login", id, code).get("user"));
                accepted.incrementAndGet();
            } catch (WebApplicationException consumed) {
                assertEquals(401, consumed.getResponse().getStatus());
            }
        });
        assertEquals(1, accepted.get());
    }

    @Test void attemptBudgetSurvivesResendAndNoOtherPurposeCanRedeemIt() {
        String id = challenges.start("login", "09120000001", Map.of(), true).get("challenge_id").toString();
        assertThrows(WebApplicationException.class, () -> challenges.verify("register", id, delivered.get()));
        assertEquals(429, assertThrows(WebApplicationException.class, () -> challenges.resend("login", id, project -> {})).getResponse().getStatus());
        for (int i = 0; i < 5; i++) assertThrows(WebApplicationException.class, () -> challenges.verify("login", id, "xxxxx"));
        assertThrows(WebApplicationException.class, () -> challenges.verify("login", id, delivered.get()));
    }

    @Test void unknownAccountsHaveARealisticChallengeAndNoDelivery() {
        String id = challenges.start("recovery", "09120000001", Map.of(), false).get("challenge_id").toString();
        assertNull(delivered.get());
        assertEquals(401, assertThrows(WebApplicationException.class, () -> challenges.verify("recovery", id, "00000")).getResponse().getStatus());
    }

    @Test void expiredButNotYetEvictedCacheEntriesCannotBeUsed() {
        String id = challenges.start("login", "09120000001", Map.of(), true).get("challenge_id").toString();
        String key = cache.entries.keySet().stream().filter(item -> item.endsWith(":" + id)).findFirst().orElseThrow();
        var expired = new java.util.HashMap<>(cache.get(key));
        expired.put("until", "1");
        cache.replace(key, expired);
        assertThrows(WebApplicationException.class, () -> challenges.verify("login", id, delivered.get()));
    }

    @Test void ticketsAreBoundToPurposeAndRealmClient() {
        var ticket = challenges.ticket("reset", Map.of("user", "alice"));
        var other = new Challenges(cache, "realm", "second-client", "other-secret", (phone, otp) -> fail());
        assertThrows(WebApplicationException.class, () -> other.take("reset", ticket));
        assertThrows(WebApplicationException.class, () -> challenges.take("first", ticket));
        assertEquals("alice", challenges.take("reset", ticket).get("user"));
        assertThrows(WebApplicationException.class, () -> challenges.take("reset", ticket));
    }

    @Test void catalogOnlyIncludesStructuredPageOrWidgetGrants() {
        assertEquals(Map.of("page", Map.of("home", List.of("view"))),
                RealmAccounts.permissions(List.of("page:home:view", "admin", "other/page:private:read", "widget::read")));
    }

    private static final class Cache implements SingleUseObjectProvider {
        final ConcurrentHashMap<String, Map<String, String>> entries = new ConcurrentHashMap<>();
        public void put(String key, long ttl, Map<String, String> value) { entries.put(key, Map.copyOf(value)); }
        public Map<String, String> get(String key) { return entries.get(key); }
        public Map<String, String> remove(String key) { return entries.remove(key); }
        public boolean replace(String key, Map<String, String> value) { return entries.replace(key, value) != null; }
        public boolean putIfAbsent(String key, long ttl) { return entries.putIfAbsent(key, Map.of()) == null; }
        public boolean contains(String key) { return entries.containsKey(key); }
        public void close() {}
    }
}
