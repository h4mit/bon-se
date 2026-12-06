# Architecture invariants

## Contents

1. Trust boundaries
2. Identity flows
3. Portal bootstrap
4. Authorization and KYC
5. Widget delivery
6. Storage and data ownership
7. Error boundaries
8. Forbidden shortcuts

## 1. Trust boundaries

```text
Browser/PWA/Native -> APISIX -> metabase-control -> dependencies
Control Portal     -> internal route -> metabase-control
```

- Browser-provided channel/proxy headers are untrusted.
- APISIX strips and injects trusted headers.
- Control/admin/docs routes remain internal and IP-restricted.
- Both frontend applications use relative `/api` through metabase-control.

## 2. Identity flows

### Control Portal

- Input: username/password for portal login. Registration carries username and
  mobile separately. Control Portal internal login remains phone/password.
- Source of truth: MongoDB `control_users`.
- No Metapod, Keycloak, OTP, registration, reset, or refresh flow.
- First Super Admin: one-time setup only while the collection is empty.
- Credential bootstrap in env/source is forbidden.
- Admin sees users; only Super Admin manages users.

### Portal Shell

- Input: username/password followed by five-digit OTP.
- Native biometric login may unlock a device-local username/password and call
  the same BFF start endpoint; OTP remains mandatory. The credential is bound
  to the current biometric enrollment and has no browser storage fallback.
- Portal Shell owns biometric storage and login execution. A remote
  authentication widget receives only availability and `otp_required` state,
  never the recovered credential.
- Only the currently mounted authentication widget may invoke biometric login
  intents. Its host-owned source id is checked on every request and handlers
  are unregistered on unmount. The separately versioned biometric settings
  contract exposes only `status`, `enable`, and `forget` to approved
  `widget-profile-*` content releases; it never exposes login. Enabling storage
  requires a server-verified session bound to the same portal after
  username/password plus OTP succeeds.
- Source of truth: Metapod.
- Login and registration have separate verify endpoints.
- BFF seals challenge in HttpOnly cookie.
- BFF encrypts upstream access/refresh tokens server-side.
- `/me` is called separately after login on the first protected portal page.
- Browser does not send an Authorization header for the challenge flow.

## 3. Portal bootstrap

```text
/:portalName/:lang
  -> context
  -> missing portal: not-found
  -> no auth release: public page
  -> active auth release + no session: auth widget
  -> session/public: runtime config and rendered page
```

- Do not call runtime config while rendering auth routes.
- Do not hard-code portal names.
- Authentication routes are enabled per portal configuration.

## 4. Authorization and KYC

- Backend permission enforcement is authoritative.
- Frontend guards/hidden buttons are UX only.
- Portal resources/scopes come from Metapod `/me` and are normalized to capabilities.
- KYC is optional per portal and independently enabled for route, layout, and proxy boundaries.
- Page and item KYC visibility is explicit: `all`, exact `registered`, or exact `verified`.
- Legacy `allowWithoutKyc: true` maps to `all`; false/missing maps to `verified`.
- Enabled layout and proxy boundaries enforce the same KYC visibility policy.
- Widget visibility never authorizes a sensitive banking operation in its destination backend.

## 5. Widget delivery

- Production widgets live in independent repositories.
- Host boundary: custom element + versioned properties/events.
- Authentication widget is assigned to a portal.
- Content widget is assigned to a page slot.
- Authentication production artifacts: `.fa.js`, `.en.js`, `.release.json`.
- Per-locale authentication bundle limit: 100 KiB.
- Authentication images are bundled; no extra object release is created.
- Shared runtime owns Angular/RxJS/Teyf.
- Preserve SRI, URL deduplication, multi-instance safety, timeout, and cleanup.

## 6. Storage and data ownership

| Data/system | Owner |
| --- | --- |
| Portal catalog, pages, releases, control users | MongoDB/control plane |
| Per-user portal theme preference | MongoDB/control plane |
| Cache, distributed limiter/state | Redis |
| Portal identity and authorization | Metapod |
| Object keys/files and storage credentials | Metadoc |
| Financial/business authorization | Destination backend |
| Native widget state | Portal Shell policy + device Keychain/Keystore |

metabase-control does not connect directly to MinIO/S3, Keycloak, PostgreSQL, Kafka, or Elastic. Startup does not create business data.

Native widget state is user-scoped from the verified Portal Shell profile and
release-scoped from the mounted host identity. A widget cannot supply either
scope or call Capacitor storage directly. Owners may mutate their allowlisted
keys; approved consumers receive read-only access. Native channels fail closed
when the session or plugin is unavailable and never fall back to web storage.

## 7. Error boundaries

- Local validation/domain errors and external dependency errors use distinct stable codes.
- Include `requestId`, operation, dependency, HTTP status, and safe upstream request ID where available.
- Never expose/log password, OTP, cookie, token, raw challenge, phone, file content, storage credential, stack trace, or sensitive upstream body.

## 8. Forbidden shortcuts

- Hard-coded `metabank` redirects/config.
- Direct browser call to Metapod/Metadoc.
- Direct MinIO/S3 SDK in metabase-control.
- Token in Local Storage or response body.
- `/me` call hidden inside OTP verify.
- Auth flow embedded permanently in Portal Shell.
- UI-only authorization.
- Startup seed for portal/user/widget.
- `forwardRef()` used to conceal an ownership cycle.

## Communications

MongoDB owns durable portal messages, notification read state and replay/outbox records. Redis distributes wakeups. The authenticated Shell shares one cancellable stream; browser ownership is derived from its hydrated BFF session. Internal agent publishing keeps the control realm and internal network boundary. See `docs/architecture/communications.md`.

The mounted host release identity authorizes communications capabilities. Versioned `widget-chat-*` and `widget-notifications-*` sources have separate action and event grants. Handler checks and subscription filtering fail closed, ignore payload identities and revoke capabilities on unmount. Generic service requests must not bypass the mailbox intent authorization.
