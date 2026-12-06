package org.bon3.portal;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import org.keycloak.util.JsonSerialization;
import static org.bon3.portal.PortalErrors.failure;

final class SmsDelivery {
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2)).followRedirects(HttpClient.Redirect.NEVER).build();

    static void send(String phone, String code) {
        String endpoint = System.getenv("BON3_SMS_URL");
        String token = System.getenv("BON3_SMS_TOKEN");
        if (endpoint == null || token == null || token.isBlank()) throw failure(503, "sms_unavailable");
        try {
            URI uri = URI.create(endpoint);
            if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || uri.getFragment() != null) throw failure(503, "sms_unavailable");
            var request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(4))
                    .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofByteArray(
                            JsonSerialization.writeValueAsBytes(Map.of("phone", phone, "code", code)))).build();
            // Close immediately after headers. Provider response bodies can carry PII.
            var response = HTTP.send(request, HttpResponse.BodyHandlers.ofInputStream());
            try (var ignored = response.body()) {
                if (response.statusCode() / 100 != 2) throw failure(503, "sms_unavailable");
            }
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw failure(503, "sms_unavailable");
        } catch (IllegalArgumentException | IOException unavailable) {
            throw failure(503, "sms_unavailable");
        }
    }
}
