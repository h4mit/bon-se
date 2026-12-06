# Security, observability, and resilience

## Security baseline

- Authenticate identity before authorization.
- Authorize server-side at every protected operation; UI hiding is not security.
- Prefer capability/permission policies over scattered role-name checks.
- Deny by default and test ownership/tenant boundaries.
- Validate JWT issuer, audience, algorithm, expiry, and key rotation policy.
- Store passwords with an appropriate password hashing algorithm and parameters.
- Apply Helmet and restrictive CORS early in bootstrap.
- Rate-limit sensitive and expensive endpoints; key limits correctly behind trusted proxies.
- Protect cookies with `HttpOnly`, `Secure`, and appropriate `SameSite`; add CSRF protection when cookie authentication needs it.
- Avoid SSRF by allowlisting destinations and blocking private/link-local ranges where URLs are user-influenced.
- Limit upload type, size, count, storage name, and processing cost.
- Parameterize database operations and prevent mass assignment.
- Redact authorization headers, cookies, tokens, passwords, financial data, and PII.

Use official guidance for [authentication](https://docs.nestjs.com/security/authentication), [authorization](https://docs.nestjs.com/security/authorization), [Helmet](https://docs.nestjs.com/security/helmet), [CORS](https://docs.nestjs.com/security/cors), and [rate limiting](https://docs.nestjs.com/security/rate-limiting).

## Structured observability

Emit structured logs with:

- timestamp, level, service, environment and version;
- request/trace/correlation ID;
- route template, method, status and duration;
- stable error code and dependency name;
- safe tenant/user identifiers only when policy permits.

Do not log the same exception in controller, service, repository, and filter. Log unexpected failures at the boundary that has complete context.

Propagate trace context through HTTP, queues, scheduled jobs, and events. Instrument inbound requests, database calls, cache, queues, and external dependencies with OpenTelemetry-compatible tracing when the platform supports it.

Define RED metrics (rate, errors, duration) for APIs and dependency-specific saturation/queue metrics. Keep metric labels bounded; never use raw URLs, user IDs, or error messages as labels.

## Health and shutdown

- Liveness reports whether the process should be restarted.
- Readiness reports whether it can safely receive traffic.
- Readiness may check critical dependencies with tight timeouts; liveness should not fail merely because a dependency is down.
- Enable shutdown hooks, stop accepting work, drain requests/consumers, flush telemetry, and close pools.
- Use the NestJS 11 `HealthIndicatorService` API for custom Terminus indicators.

## Resilience

- Set explicit connect/request/idle timeouts.
- Retry only transient, idempotent operations with bounded exponential backoff and jitter.
- Use idempotency keys for externally retried commands.
- Apply circuit breakers or concurrency limits to protect constrained dependencies when justified.
- Use bulkheads for independent critical dependencies.
- Validate upstream payloads; successful HTTP status does not guarantee a valid contract.
- Avoid remote calls inside database transactions.
- Use an outbox for events that must follow a committed write.
- Handle duplicate messages and preserve ordering only where the domain requires it.

## Performance

Measure first. Check N+1 queries, missing indexes, unbounded lists, serialization cost, request-scoped providers, synchronous CPU work, large payloads, connection pools, and cache correctness. Move CPU-heavy work to workers when it blocks the event loop. Cache only with explicit key, ownership, TTL, invalidation, and stampede strategy.

Official references: [Logger](https://docs.nestjs.com/techniques/logger), [Health checks](https://docs.nestjs.com/recipes/terminus), [Performance](https://docs.nestjs.com/techniques/performance), [Queues](https://docs.nestjs.com/techniques/queues).
