# Communications rollout and rollback

## Prerequisites

- MongoDB must be a replica set (or sharded deployment supporting transactions). The existing standalone development MongoDB cannot execute communication writes. The API reports `communications_replica_set_required` for this condition; operators must provision a replica set before enabling the feature. Do not reconfigure an existing database automatically.
- The database team creates the five indexes documented under communications in [mongodb-indexes.md](mongodb-indexes.md), including all three unique indexes, before traffic. Production `autoIndex` stays disabled.
- Existing `REDIS_URL` and `METABASE_ENVIRONMENT` configuration supplies the bus and environment namespace. There are no new required environment variables and no env files/examples are changed.
- Configure `features.communications.enabled: true` in the portal's existing runtime/branding feature flags after the API and indexes are ready. It is off when absent. The backend API remains authenticated independently of this UI rollout flag.

## Gateway

Route `/api/portal/*/*/communications/stream` to Control through the existing APISIX/Ingress boundary. Disable response buffering, caching and compression for this streaming route; keep `Content-Type: text/event-stream`, `Cache-Control: no-store, no-transform`, `X-Accel-Buffering: no` and the stream body intact. Allow read/idle timeouts longer than the 15-second heartbeat and a request lifetime beyond the server's 90-second rotation (for example 120 seconds). Preserve `Last-Event-ID` when forwarding requests. The SPA nginx intentionally returns 404 for `/api`; it must not become an API upstream. Continue stripping browser trusted headers and injecting channel/proxy identity using the existing gateway policy. Do not weaken CSP, cookie, CORS or network allowlists.

Fetch streaming is same-origin and sends credentials. `ngsw-bypass: true` excludes the long-lived response from Angular service-worker handling. The ordinary six-request manager and GlobalProgressBar never own the SSE connection.

## Acceptance

Test a notification and an agent message through the internal API; observe their raw SSE frames and fetch their HTTP history in the corresponding signed-in portal. Test Persian text and both route locales. Retry a message using the same key and verify the same event ID. Verify a changed payload with the same key returns 409, read state survives restart, and cross-user/cross-portal requests reveal no records.

Run two Control instances and verify a write on one wakes a stream on the other. Restart one instance and resume from its cursor. Disconnect Redis temporarily in an isolated test environment: pending outbox records must remain, existing streams must recover from MongoDB at their next heartbeat, and new requests requiring the limiter fail closed. Reconnect Redis and verify outbox draining resumes. Check logout, session expiry, repeated navigation, background/foreground and slow/disconnected consumers. Confirm stream requests do not leave the progress bar running.

The replica-set integration test creates and drops only a randomly named `metabase_communications_test_*` database; supply a disposable test server explicitly:

```bash
COMMUNICATIONS_TEST_MONGO_URI='mongodb://127.0.0.1:27027/?directConnection=true'   NODE_OPTIONS=--max-old-space-size=2048   pnpm exec nx run metabase-control:communications-integration --parallel=1
# Optional: set COMMUNICATIONS_TEST_REDIS_URL to a disposable Redis server
# to also verify fanout to two instances and durable outbox acknowledgement.
pnpm exec nx e2e metabase-control --parallel=1
```

Observe `communication_bus_unavailable`, `communication_bus_start_failed`, `communication_outbox_retry` and `communication_stream_closed` logs. Messages never include tokens, text or upstream exception bodies. Alert on repeated outbox retries and backlog growth in `portal_communications` with `published: false`; monitor connections, socket/file descriptors and database latency at the gateway/platform layer. Define data retention with operations before changing the append-only replay contract; no TTL cleanup is provisioned by this implementation.

## Rollback

Disable the portal feature flag, then deploy the preceding application version. Connections close during shutdown; mounted hosts remove subscriptions when their feature flag/context changes. Keep both collections and indexes so replay/history and idempotency survive re-enabling. Do not drop messages, counters or pending outbox entries. Startup does not seed any users, conversations or notifications. A rollback does not undo already delivered messages or notifications.

SSE operates while the page/application is active. Background push delivery and provider-specific bot orchestration are separate integrations.

## Reviewed widget source assignments

Before exposing the optional capability, assign only reviewed versioned `widget-chat-*` releases to chat and `widget-notifications-*` releases to notifications. The families have separate actions and event payloads. A feature flag or a payload-supplied source ID does not grant access. Verify both an approved release and an unrelated release: the unrelated release must fail to subscribe/list/read/history/send, and the notification release must never receive chat events (or vice versa). Replacing a slot must revoke the old host API. These checks add no environment variables or persistence/schema changes.
