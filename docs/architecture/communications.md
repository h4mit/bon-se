# Portal communications and SSE

Bon3 provides a durable, user-scoped mailbox for notifications and conversations. A conversation is a caller-defined identifier inside one portal user's mailbox; its counterpart can be an operator, a bot adapter or another internal service. This is message transport and history, not a bot implementation or a shared multi-user room.

## Ownership and transport

The browser calls only the BFF. `CommunicationService` derives the internal user reference from the hydrated, live portal session and checks the route portal against that session. Neither a body nor a query parameter selects the browser's owner. Control identities cannot use the portal mailbox. Internal publishing uses `/admin/communications`, the existing internal-network boundary, authoritative control identity and `admin.manage` permission. A bot adapter invokes the exported use case from a trusted backend composition root, or an explicitly authorized internal integration; no provider credentials belong in widgets. Existing control authentication is not a machine-identity credential provisioning API.

Each record in `portal_communications` is both the durable message/notification and its pending outbox entry. The counter and event insert commit in one MongoDB transaction with snapshot reads and majority writes. The owner counter serializes concurrent writers. The unique owner/idempotency index ensures retrying the same content returns the same event; reusing the key for different text, title, conversation or sender fails with `idempotency_key_reused`. Keys are scoped by owner and operation/sender. Conversation history and notification read state are retrieved from these durable records.

The outbox worker checks at most 100 pending records once per second. It publishes only an owner wakeup through an environment-prefixed Redis channel, then marks the record published. Duplicate wakeups after a worker crash or concurrent workers are harmless: each connection queries the durable ordered log from its own cursor. Redis is not a message store. A live connection also checks MongoDB every heartbeat, so a missed Redis wakeup delays delivery by up to 15 seconds without losing committed messages.

## Browser contract

Base path: `/api/portal/:portalName/:lang/communications`.

| Method | Relative route                                    | Behavior                                                     |
| ------ | ------------------------------------------------- | ------------------------------------------------------------ |
| GET    | `/stream?after=0`                                 | Raw SSE; `Last-Event-ID` overrides `after`                   |
| GET    | `/notifications?after=0`                          | Notification history including `readAt`                      |
| PATCH  | `/notifications/:id/read`                         | Idempotent owned read state plus a durable read event        |
| GET    | `/conversations/:conversationId/messages?after=0` | Messages for one conversation and owner                      |
| POST   | `/conversations/:conversationId/messages`         | `{ text, idempotencyKey }`; sender is server-assigned `user` |

History pages contain `{ items, cursor, hasMore }`, with at most 50 records. Continue with the returned cursor while `hasMore` is true. REST responses use the normal Bon3 envelope. SSE is written directly to the response and bypasses the envelope; errors before opening use the normal HTTP error handling. An error after opening closes the stream without exposing exception details.

```text
id: 7
event: portal.event.v1
data: {"version":1,"id":"0123456789abcdef01234567","cursor":7,"type":"chat.message.created","occurredAt":"2026-10-28T00:00:00.000Z","data":{"text":"Hello","sender":"agent","conversationId":"assistant-01"}}

```

The SSE `id` is the numeric owner cursor; the JSON `id` is the stable event identity. Types are `chat.message.created`, `notification.created` and `notification.read`. Notifications have `data.title` and `data.text`; read events identify the notification in `data.notificationId`. A conversation identifier is 1–128 ASCII letters, numbers, `_` or `-`. Text is 1–4000 characters with at least one non-whitespace character; title is 1–160 characters. Idempotency keys contain 8–128 ASCII letters, numbers, `_` or `-`.

Consumers deduplicate by event ID and reconcile with HTTP history. The SSE connection delivers events, not proof that a human read a message. Replay currently retains the complete durable log and does not expire cursors. Do not add TTL or delete event rows/counters without defining a compatible snapshot/reset protocol first. No automatic retention policy is installed.

## Internal publishing

Base path: `/api/admin/communications/:portalName/:userId`, where `userId` is an internal MongoDB reference already associated with a hydrated portal session.

| Method | Relative route   | Behavior                                                      |
| ------ | ---------------- | ------------------------------------------------------------- |
| GET    | `?after=0`       | Inspect the target mailbox                                    |
| POST   | `/notifications` | `{ title, text, idempotencyKey }`                             |
| POST   | `/messages`      | `{ conversationId, text, idempotencyKey }`; sender is `agent` |

Do not send an internal user reference or control cookie to a portal widget. These endpoints are not public webhook receivers. Widget visibility does not authorize a bot to perform business operations: the destination backend still owns those permissions.

## Host and widget lifecycle

The portal feature flag `features.communications.enabled` enables the Shell integration. A signed-in Shell opens one fetch-based SSE connection per tab and forwards `portal.communication.event.v1` through the existing `widgetHostApi.subscribe` capability. Public anonymous portals and auth routes do not connect. Stream requests use a relative `/api` URL, same-origin cookies, the current channel and a service-worker bypass; they intentionally stay outside Angular's request queue and global loading indicator. Normal history and write requests still use HttpClient and host interceptors.

The connection and intent handlers are scoped to the mounted Shell and are removed on logout, viewer/context change or destruction. Cursors live in memory in that subscription, never in shared web storage. Reconnect uses bounded exponential delay with jitter; clean server rotation reconnects promptly. Both the client and server discard their connection resources on cancellation. One server connection lasts at most 90 seconds, sends a heartbeat every 15 seconds and revalidates its session before each replay batch. Session revocation or claim rebinding closes it on its next check. Slow consumers get at most 10 seconds to drain a frame. There are at most six connections per owner per instance and 1000 connections per instance; opening is limited to 30/minute/owner and message/notification writes to 120/minute/owner. Redis limiter failure rejects new connections/writes with 503; an existing stream can still replay from MongoDB.

This capability is additive to host API v1 and does not change widget artifacts, manifest schema or runtime dependencies. Older hosts do not expose these optional intent handlers. See the widget-kit guide for the framework-neutral integration example.

## Verification and operations

See [communications operations](../operations/communications.md), [database indexes](../operations/mongodb-indexes.md) and [Postman requests](../auth/metabase-communications.postman_collection.json).

### Authorized communication widget sources

Communications capabilities are granted only to these host-owned, versioned release ID families:

| Mounted release ID                                            | Allowed actions                                                | Events received on `portal.communication.event.v1` |
| ------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------- |
| `widget-chat-<major>.<minor>.<patch>[-<prerelease>]`          | `portal.chat.messages.v1`, `portal.chat.send.v1`               | `chat.message.created`                             |
| `widget-notifications-<major>.<minor>.<patch>[-<prerelease>]` | `portal.notifications.list.v1`, `portal.notifications.read.v1` | `notification.created`, `notification.read`        |

The release ID comes from the host's mounted, published widget assignment. Widget payloads or a widget-supplied context cannot choose it. Both the host bridge and the Shell's intent handlers validate the source; missing, malformed, unrelated and cross-capability sources fail closed with `communication_source_forbidden` before any HTTP operation. Only approved sources can subscribe to the event channel, and each receives only its own event types. Subscriptions to communication command payloads and unknown reserved communication actions are denied. Widgets cannot publish the host-owned event through `execute`.

The host binds identity to one mount rather than reading a mutable slot ID on each call. Unmount, replacement and failure clean up subscriptions and revoke retained host references (`widget_host_unmounted`). Generic `widgetHost.request` is for registered service proxies: it rejects the reserved `portal` service namespace and dot-segment traversal (`widget_service_request_invalid`), so mailbox calls use the authorized intent contract.

These are host capability checks for reviewed, same-origin widget releases. Backend session, portal ownership, CSRF and internal publishing authorization remain authoritative. This does not introduce a browser isolation sandbox for arbitrary widget JavaScript. Adding another communication widget family requires a reviewed policy/contract update; enabling the portal feature flag alone grants no widget access.
