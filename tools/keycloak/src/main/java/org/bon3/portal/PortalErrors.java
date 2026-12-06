package org.bon3.portal;

import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.Map;

final class PortalErrors {
    private PortalErrors() {}

    static WebApplicationException failure(int status, String code) {
        return new WebApplicationException(Response.status(status).type(MediaType.APPLICATION_JSON_TYPE)
                .header("Cache-Control", "no-store").entity(Map.of("success", false, "code", code)).build());
    }

    static Response data(Object value) {
        return Response.ok(Map.of("success", true, "data", value)).header("Cache-Control", "no-store").build();
    }

    static String field(Map<String, String> body, String name, int max) {
        String value = body == null ? null : body.get(name);
        if (value == null || value.isBlank() || value.length() > max) throw failure(400, "invalid_input");
        return value;
    }
}
