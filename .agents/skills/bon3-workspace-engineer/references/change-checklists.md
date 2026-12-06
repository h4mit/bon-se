# Change checklists

## Contents

1. General implementation
2. Angular
3. NestJS/API
4. Authentication
5. Portal/page/KYC
6. Widget
7. Storage/proxy
8. Environment/production
9. Merge conflicts
10. Documentation

## 1. General implementation

- [ ] Read repo instructions and inspect dirty worktree.
- [ ] Query affected projects/targets through Nx.
- [ ] Trace the full request path.
- [ ] State invariant and owner.
- [ ] Make the smallest coherent change.
- [ ] Cover failure and authorization paths.
- [ ] Run Nx lint/test/production build with no warnings, twice; e2e and Lighthouse for portal changes.
- [ ] Update contract/docs/examples.
- [ ] Report remaining risk.

## 2. Angular

- [ ] Inline Angular component templates and styles are forbidden, including test components. Use adjacent `.html` and `.scss` files via `templateUrl` and `styleUrl`/`styleUrls`; ESLint reports inline metadata as an error.

- [ ] Standalone, zoneless, signals, built-in control flow.
- [ ] Explicit `ChangeDetectionStrategy.OnPush` (never `Eager`); template state is signals.
- [ ] Private writable state and readonly public state.
- [ ] `HttpClient` + relative `/api` + established interceptor.
- [ ] No duplicate envelope/error/credential wrapper in widgets.
- [ ] `fa`/`en`, RTL/LTR and XLIFF updated.
- [ ] Route guard and backend permission aligned.
- [ ] Loading/error/retry does not create repeated `/me` calls.
- [ ] Async tests wait for stability.
- [ ] Components stay small and independent (SKILL.md, "Keep components small"): template ≤ 150 lines, class ≤ 250 lines, no style-budget increase; states, dialogs, pickers and SVG illustrations are their own components.
- [ ] Multi-business forms: one parent `FormGroup`, sections as child components through `ControlContainer`/`formGroupName`; no section-owned form, submit or reset.
- [ ] Loads are `rxResource`/`resource` keyed by their inputs (cancelled on change); no manual sequence counters or "is this still the current portal?" checks after `await`.

## 2.1 Native mobile

- [ ] Android native application code is Kotlin; no Java application code was added or extended, and touched Java implementation was migrated.
- [ ] iOS native UI is SwiftUI; UIKit is limited to the minimal required Capacitor/lifecycle host and contains no screen construction.
- [ ] Native tests, examples, generators and templates preserve the Kotlin/SwiftUI rule.
- [ ] Android and iOS compile through their Nx targets, with device-level verification recorded when behavior depends on native lifecycle or hardware.

## 3. NestJS/API

- [ ] DTO rejects unknown/malformed/boundary input.
- [ ] Controller remains transport-only.
- [ ] Repository does not leak persistence models.
- [ ] External adapter has timeout, size limit and safe mapping.
- [ ] Error code and Swagger example are stable.
- [ ] Structured logs redact secret/PII.
- [ ] Success, validation, authz and dependency failure tested.

## 4. Authentication

- [ ] Control vs Portal realm remains separate.
- [ ] portal login uses username/password; registration maps username and
  phone to Keycloak username/mobile without exposing project or challenge IDs.
- [ ] OTP length is five.
- [ ] challenge/token remains server/cookie-owned.
- [ ] login/register verify endpoints are not mixed.
- [ ] `/me` remains a separate post-login call.
- [ ] refresh rotation/revoke and replay considered.
- [ ] CSRF, cookie flags, no-store and rate limiting preserved.
- [ ] cross-portal isolation tested.

## 5. Portal/page/KYC

- [ ] Context validates portal before auth/runtime config.
- [ ] Missing portal reaches not-found.
- [ ] Portal without auth widget remains public.
- [ ] Draft/publish/rendered contracts round-trip.
- [ ] Static dashboard hero remains present.
- [ ] Background/action bar/padding and page metadata persist.
- [ ] Action-bar badge service paths open only GET of that exact path, follow page audience/KYC, and close when the page is unpublished.
- [ ] `all`/`registered`/`verified` KYC visibility and legacy `allowWithoutKyc` mapping tested for menus, direct pages, rendered layout items, and proxy.
- [ ] Delete validates or cleans references.

## 6. Widget

- [ ] Widget identity/version/element tag agree.
- [ ] Localized bundle URLs and SRI match bytes.
- [ ] Authentication vs content assignment is correct.
- [ ] Authentication release has exactly three artifacts.
- [ ] Authentication bundles remain at or under 100 KiB.
- [ ] Angular/RxJS/Bon3 elements are externalized.
- [ ] Multiple instances and repeated navigation clean up correctly.
- [ ] Widget uses host API or relative `/api` only.

## 7. Storage/proxy

- [ ] Native widget storage derives user scope from the verified Host session.
- [ ] Mounted release policy distinguishes owners from read-only consumers.
- [ ] Key and UTF-8 value size are allowlisted in Host and native code.
- [ ] Native storage has no browser fallback; remove is idempotent and clear is scoped.
- [ ] Logout/account switch cleanup and Android/iOS device persistence are tested.
- [ ] S3 is the only object-storage boundary.
- [ ] Prefix/key/path traversal and MIME/size are validated.
- [ ] Delete behavior is idempotent and reference-safe.
- [ ] Proxy target is allowlisted and protected from SSRF.
- [ ] Hop-by-hop/sensitive headers are removed.
- [ ] Timeout and maximum response size are bounded.
- [ ] Upstream identity is visible in safe error logs.

## 8. Environment/production

- [ ] development/stage/production semantics remain aligned.
- [ ] Validator, Compose and all env examples agree.
- [ ] No secret/default production credential is committed.
- [ ] Swagger remains disabled in production.
- [ ] Migration and rollback/forward-fix are documented.
- [ ] Health/readiness and graceful shutdown remain valid.
- [ ] Deployment/backup/restore impact is documented.

## 9. Merge conflicts

- [ ] Read base, ours and theirs; do not select one side blindly.
- [ ] Preserve public contract fields introduced by both sides.
- [ ] Search conflict markers and run `git diff --check`.
- [ ] Compile/test both affected layers.
- [ ] Confirm external branch is an ancestor after merge.
- [ ] Confirm autostash/local user changes were restored.

## 10. Documentation

- [ ] The root `README.md` describes implemented state only.
- [ ] Future work is in `docs/roadmap.md`.
- [ ] API change updates Swagger/Postman/domain docs.
- [ ] Architecture change updates AGENTS and project skill.
- [ ] No `README.md` exists outside `docs/` except the root `README.md`.
- [ ] Links are relative and valid.
- [ ] No real secret, personal credential, token or production address appears.

## 11. Organization and client-only runtime

- [ ] Types live under `types/`; runtime constants and implementations are separate.
- [ ] Frontend files use feature subfolders and component companions remain colocated.
- [ ] No bare returns, including tests; loops, cancellation and finally cleanup preserve behavior.
- [ ] Generic app helpers are in libraries through public exports.
- [ ] No SSR/hydration/platform guards or unused SSR dependencies; widget-kit remains unaffected.
- [ ] Configuration is explicit and validated; obsolete localStorage settings are ignored.
- [ ] Env files/examples are untouched; required/obsolete variables are reported to operations.
- [ ] No commit/push/merge without authorization; future dev merges use --no-ff.

- [ ] Small frontend features stay flat; introduce component/helper folders only where needed and avoid redundant nesting. Type declarations remain in `types/`.
