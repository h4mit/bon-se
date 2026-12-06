<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e., `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm exec nx test`) - this avoids using a globally installed CLI
- Use Nx project graph and resolved target configuration instead of guessing from paths or partial `project.json` files
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md` when present
- Never guess unfamiliar CLI flags; check `--help` or Nx documentation

## Scaffolding & Generators

- For creating, moving, or removing apps/libs and project structure, invoke the `nx-generate` skill first
- Read the selected generator implementation, run a dry-run, then run it with `--no-interactive`

<!-- nx configuration end-->

# Bon3 Workspace Instructions

## Required context

Before any material change:

1. Read [`docs/engineering/agent-guidelines.md`](docs/engineering/agent-guidelines.md).
2. Invoke the project skill [`bon3-workspace-engineer`](.agents/skills/bon3-workspace-engineer/SKILL.md).
3. Use `angular-developer` for Angular 22 work and `nestjs-software-engineer` for NestJS 11 work.
4. Inspect `git status`; preserve user changes and avoid unrelated edits.
5. Query the Nx graph/targets instead of relying on this memory when exact state matters.

The architecture overview is [`docs/architecture/README.md`](docs/architecture/README.md). Operations are in [`docs/operations/README.md`](docs/operations/README.md), and future work belongs only in [`docs/roadmap.md`](docs/roadmap.md). Keep the complete project overview in the root `README.md`; every other repository `README.md` belongs under `docs/`.

## Non-negotiable architecture

- `portal-shell` and `bon3-control-portal` call only `bon3-control` from the browser.
- Portal user identity belongs to Metapod; Control Portal identity belongs to the internal MongoDB-backed control auth.
- A portal user's selected theme is Bon3-owned preference data keyed by the internal user reference and portal; browser input never supplies the owner identity.
- Control Portal never uses Metapod, Keycloak, OTP, registration, or password-reset flows.
- Browser code never stores or transmits Metapod challenge/access/refresh tokens. The BFF owns token custody and cookies.
- `/api/auth/portal/me` is a separate call after successful login and is not embedded in OTP verification.
- Object storage always goes through Metadoc. Do not add direct MinIO/S3 SDKs, endpoints, buckets, or credentials.
- Do not add direct Keycloak, PostgreSQL, Kafka, or domain-level Elastic integrations. Observability uses the approved RUM/OTLP -> Collector -> Elastic boundary only.
- Startup must not seed portals, pages, widgets, or users. Use explicit APIs and reviewed migrations.
- A portal may be public. Absence of an active authentication widget must not block the portal.
- Never hard-code `bon3`; portal identity comes from `/:portalName/:lang` and backend context.

## Project map

### Applications

- `apps/bon3-control`: NestJS control-plane API/BFF for auth, portal catalog, pages/layouts, widgets, proxying, storage integration, and observability.
- `apps/bon3-control-portal`: internal Angular admin UI for users, portals, pages, layouts, services, and widget releases.
- `apps/portal-shell`: Angular web/PWA/Capacitor host for dynamic portals and remote widgets.

### Control libraries

- `libs/control/contracts`: framework-free public contracts. No Angular, NestJS, Mongoose, decorators, or HTTP.
- `libs/control/validators`: pure shared validators. No framework/persistence/UI dependencies.
- `libs/control/client`: typed frontend clients and transport concerns. No page state or backend business logic.

### Meta libraries

- `libs/platform/core`: generic frontend infrastructure, localization, settings, HTTP, errors, loading, theme, and intents.
- `libs/platform/ui`: shared UI primitives/composition.
- `libs/platform/shell`: portal shell features, menu, navigation, and authentication widget host.
- `libs/platform/portal-runtime`: rendered page/layout/slot execution and KYC filtering.
- `libs/platform/widget-contracts`: framework-free host/widget browser contract.
- `libs/platform/widget-runtime`: remote script loading, SRI, custom elements, context/config, events, and cleanup.
- `libs/platform/features/dashboard` and `libs/platform/features/transfers`: installed reference features.

### Tooling

- `tools/widget-kit`: independent widget repository templates and artifact validation/publishing.
- `tools/widget-runtime`: shared widget runtime (`bon3-angular@2.0.0`, an ES module: Angular, RxJS, Angular forms, Teyf's page theme and one lazy chunk per Teyf component).
- `tools/workspace-tools`: local Nx plugin/generators.
- `tools/mobile`, `tools/i18n` and `tools/dev`: focused operational tooling. There are no manual database migrations; production MongoDB indexes are owned by the database team (`docs/operations/mongodb-indexes.md`).

## Angular 22 rules

- Keep applications standalone, zoneless, signal-first, and on built-in template control flow.
- Prefer `input()`, `output()`, `model()`, `signal()`, `computed()`, and `linkedSignal()`.
- Keep components small and independent (template ≤ 150 lines, class ≤ 250 lines, no style-budget increase): extract states, dialogs, pickers and SVG illustrations into their own components; split multi-business forms into child sections bound to the parent `FormGroup` via `ControlContainer`. Enforced in reviews; see the `bon3-workspace-engineer` skill.
- Keep writable signals private and expose readonly state.
- Use `effect()` only for side effects; derive state with `computed()` or `linkedSignal()`.
- Use `inject()` and lazy standalone routes. Do not add NgModules or `zone.js`.
- `ChangeDetectionStrategy.OnPush` is Angular 22's default; still write it on every component (lint enforces it) and never use `ChangeDetectionStrategy.Eager`. Template state is signals; a plain field the template reads must become a signal.
- `HttpClient` uses Angular 22's `fetch` backend; add `withXhr()` only where upload progress is required.
- TypeScript 6 is `strict` with `esModuleInterop`; no `baseUrl`, `node10` resolution or `ignoreDeprecations`. Fix deprecations and type errors instead of silencing them.
- Keep RxJS at async boundaries; use `toSignal()` for UI-facing observable state and `takeUntilDestroyed()` for subscriptions.
- Use `HttpClient` with relative `/api` URLs and host interceptors. Do not duplicate transport/envelope/error handling in widgets.
- Preserve `@angular/localize`/XLIFF. `fa` is RTL and `en` is LTR; document direction and layout must update together.
- Use Teyf through its Angular adapters: every component lists the ones it renders (`imports: [TeyfMenuItem]` from `@teyf/angular/menu-item`); no `CUSTOM_ELEMENTS_SCHEMA` and never the `@teyf/design-system` root. Bon3 provides one version of Teyf per page. Widgets load Teyf components lazily from `Bon3WidgetRuntime.modules.teyf`. The runtime also provides Teyf's page theme when the page does not load it, while Portal Shell loads it from `index.html`.
- Route/menu/button permission checks improve UX but never replace backend authorization.

## Native mobile rules

- All native Android application code is Kotlin. Do not add or extend Java application code; when a native Android feature touches an existing Java file, migrate the touched implementation to Kotlin in the same change. Android resource XML may remain declarative.
- All native iOS UI is SwiftUI. Do not build screens, states, or reusable views with UIKit or storyboards. Keep UIKit only as the minimal Capacitor/lifecycle hosting boundary when the platform requires it, and host SwiftUI content from that boundary.
- Apply these rules to production code, tests, examples, generators, and mobile tooling templates so regenerated native projects do not reintroduce Java or UIKit UI.

Native receipt export stays Teyf-owned: the `TeyfReceipt` Capacitor plugin accepts bounded PNG/text only, saves through Photos add-only or Android MediaStore/system picker, and opens the system share sheet. Never pass URLs, credentials or user identities to it, or report native persistence from a browser blob download. See `docs/operations/README.md` for the coordinated app/Teyf rollout.

Native widget state uses only the versioned `device.storage.*` host intents.
The Shell derives user scope from its verified profile and authorizes the
mounted release through the widget-contracts storage policy. Widgets never
import Capacitor storage, supply user scope, or fall back to browser storage on
a native channel. Android uses the local Kotlin AES-GCM/Keystore plugin and iOS
uses the local Swift Keychain plugin; values and identifiers are never logged.
See `docs/architecture/widget-secure-storage.md`.

## NestJS 11 rules

- Validate every external payload with DTOs and the strict global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`).
- Controllers translate transport only; services/facades own use cases; repositories own persistence; adapters own external integrations.
- Use constructor injection, explicit return types, typed configuration, and stable error codes.
- Never expose Mongoose models as public API contracts.
- Bound remote calls with timeout and size limits. Retry only idempotent operations with bounded policy.
- Do not hold database transactions across network calls.
- Page/widget reference writers and deletes use the MongoDB `reference_coordination` transaction boundary. Every competitor writes the same resource key; Redis and process-local locks are not substitutes.
- Widget artifact cleanup starts only after the deleting state commits. Its retry payload remains durable before Metadoc is called, and MongoDB metadata is finalized in a later transaction.
- Do not leak stack traces, upstream bodies, storage internals, passwords, OTPs, cookies, tokens, or PII.
- Include request/correlation context and dependency identity in structured errors and logs.
- Avoid `forwardRef()` as a cycle workaround; move genuine cross-domain orchestration to a facade/composition root.
- Organise each module by feature folder (e.g. `portal/catalog`, `portal/pages`, `auth/session`); inside a feature, put every file in a type subfolder (`controller/`, `service/`, `facade/`, `repository/`, `dto/`, `mapper/`, `policy/`, `guard/`, `interceptor/`, `client/`, `helper/`, `spec/`, ...). Only `*.module.ts` and `schema/` stay at the module root.
- A repository is an abstract class in `x.repository.ts` (the DI token) with its Mongoose implementation `XRepositoryImpl` in `x.repository.impl.ts`, bound with `{ provide: X, useClass: XRepositoryImpl }`. Consumers depend on the abstraction only.
- Repositories hold persistence only; business rules live in services or pure `*.policy.ts` functions. Controllers stay thin (DTO in, use case call, response out).
- Inject `Logger` instead of `new Logger()` or `console.*`. Shared spec fixtures go in `*.test-helpers.ts` (excluded from the app build).
- Services (proxy target + access contract) are written only through `/admin/services` (`ServicesAdminService`), which orders the two writes without transactions; the proxy reads targets and contracts, and there are no proxy-rule records.
- ESLint warnings are defects: `nx lint bon3-control` must report zero warnings.

## Authentication and authorization

- Portal login input is `username` and `password`; portal registration also
  carries `username` plus `phone`, national code, and password confirmation.
  Control Portal internal auth remains `phone` and `password`.
- OTP length is five unless a future versioned contract explicitly changes it.
- Native biometric login is a convenience wrapper around the same
  username/password start endpoint; OTP remains mandatory. Credentials are
  protected with the current biometric set in iOS Keychain/Android Keystore,
  never web storage. The host starts login and never returns recovered
  credentials to a remote widget. Login intents remain exclusive to the
  currently mounted authentication widget; handlers are removed with that
  widget. The versioned `widget-profile-*` content widget may use only the
  separate settings contract (`status`, `enable`, `forget`), never `login`.
  Enabling storage requires a server-verified session for the same portal and
  happens only after the normal username/password plus OTP flow succeeds.
- Login verify and registration verify use their distinct Metapod endpoints.
- Challenge IDs are read from the upstream body by the backend and sealed in HttpOnly cookies; they are absent from browser request bodies.
- Portal access/refresh tokens remain encrypted server-side.
- Control setup is enabled only while `control_users` is empty and has no env/bootstrap credential.
- Control user management is persisted in MongoDB. Admin can view; only Super Admin can create/update/disable/reset users.
- Backend and frontend permissions must align. Authorization is fail-closed at backend boundaries.
- KYC enforcement boundaries are portal-configurable through `kycChecks`: `route`, `layout`, and `proxy`. Page and item visibility remains `all`, exact `registered`, or exact `verified`. Legacy item `allowWithoutKyc: true` maps to `all`; false/missing maps to `verified`.

## Portal and page rules

- Bootstrap with the portal context endpoint. Invalid/missing portals route to `/not-found`.
- Do not fetch runtime page/config while rendering intro/login/register/OTP/reset screens.
- Layout is orientation-based: horizontal items share rows; vertical items occupy sections.
- Page builder loads existing backend state before editing and must make already-used widgets visible.
- Preview should use the real runtime renderer in a large modal.
- Action bar, background, padding, permissions, KYC access, and page metadata must round-trip through contracts, DTOs, persistence, and rendering.
- Both portal-shell and the control portal use the top `GlobalProgressBar` with no blocking overlay, and effects that trigger loads run them inside `untracked`. HTTP goes through `loadingInterceptor` then `requestManagerInterceptor` (shared in-flight GETs, max 6 concurrent, newest first, cancel on unsubscribe); opt out only with `SKIP_REQUEST_MANAGER`/`SKIP_GLOBAL_LOADING`.
- Page widget slots are `@defer (on viewport)` with spinner placeholders; only fetch the service catalog when a section needs it. Lazy behavior must be checked on a production build (HMR loads `@defer` eagerly).
- Schema `padding` is normalized (`"16"` -> `16px`, invalid dropped). Keep bottom-navigation clearance (`--shell-bottom-clearance`) and iOS safe-area insets when changing page/shell layout; regular pages use `min-height: calc(100dvh - var(--shell-bottom-clearance, 0px))` (never plain `100dvh`) and their parents must not fix a height.
- Error pages must not rely on `location.back()`; use `goBackOrHome` with `NavigationHistory`.
- Never add a blocking `<script>` to `apps/portal-shell/src/index.html`. The shared widget runtime is preloaded there and executed by `WidgetRuntimePreloader` when idle; Teyf elements used in shell templates must be listed in `styles.scss` (`:not(:defined)` hidden) and kept off the critical path: render them in lazy routes or inside `@defer` so their adapters load in a separate chunk. Measure load changes with a throttled run (see `docs/architecture/README.md`).
- Per-user BFF responses cached on the client (menu, service catalog, rendered pages) must be keyed by `RuntimeConfigService.viewer()`. The auth widget signs in/out directly against the BFF; `PortalAuthService.syncSession` (run by `portalAuthGuard` on public and protected portals) detects that via the `b3_csrf` cookie and refreshes those caches, so sign-in never needs a page reload. KYC changes are server-driven: a successful change through a service flagged `refreshesSession` makes the BFF reissue the access token and the readable `b3_viewer` cookie, which `readSessionMarker` includes, so the portal reloads per-user data (instantly via `cookieStore` in `PortalSessionTriggers`, else on the next navigation). `/me` is also reloaded when entering or returning to the dashboard (`dashboardRefreshGuard`, which runs for `dashboard/**` widget routes too), on the optional `portal.session-changed` widget intent and when the tab becomes visible; never poll the session by time. `PageLayout` tracks widgets by the viewer of the shown page, so a new viewer remounts them.
- KYC denials never fall to `/not-found`: `kyc_required` and `kycGuard` (menu routes) go to `kyc-required`; `kyc_level_forbidden` goes to `kyc-level-forbidden`.
- CSP/clickjacking/CORP headers come from `tools/nginx/render-security-headers.sh` (SPA) and `apps/bon3-control/src/config/security-headers.ts` (API); see `docs/operations/README.md`. No inline scripts, inline event handlers or `eval` in the shells, and keep `inlineCritical: false` in optimized builds. External origins are added through `BON3_CSP_*` env, never by loosening the policy; `'self'` already covers every portal domain.
- SPA images precompress text files for nginx `gzip_static`; keep `/config` out of it because deployments may replace those files.
- Dependency calls (Metapod, MetaTi, proxy) send the resolved client via `client-forwarding.ts` (`X-Forwarded-For`, `X-Real-IP`, `Forwarded`, `User-Agent`); never forward browser-supplied `X-Forwarded-*`.

## Widget rules

- Production remote widgets live in independent repositories.
- Integration is a versioned custom-element/browser contract, not an internal import.
- Authentication widgets are portal assignments; content widgets are page-slot assignments.
- A production authentication release has exactly three platform artifacts: Persian bundle, English bundle, and release metadata.
- Each authentication bundle has a 100 KiB production target. The temporary
  Rive exception is warning-only and the upload transport ceiling is 20 MiB;
  restoring the strict gate remains tracked in `docs/roadmap.md`.
- Authentication images/assets are embedded in the widget bundles; do not create separate MinIO/Metadoc release files for them.
- Do not duplicate Angular, RxJS, Angular forms or Teyf in feature or widget bundles; they come from the shared runtime.
- Preserve SRI, script URL deduplication, element verification, multi-instance safety, timeout handling, and unmount cleanup.
- Widget-to-widget communication goes through public host events/intents.
- Shared native widget state goes through `device.storage.*`; write/delete/clear
  are owner-only and approved consumers are read-only. The mounted release id,
  not a payload field, selects the capability.
- The widget kit template ships `AGENTS.md`, `README.md`, skills and `check:rules` because widget repositories cannot see this workspace; update them with any host contract or layout change (see `docs/widget/widget-kit.md`).
- Widget global CSS is host-managed by `WidgetStyleScopeService` (enabled only while mounted, `*`/`html`/`body`/`:root` scoped to the widget element). Fix style bleed in the host, not by editing widgets.

## Security and operations

- Control/admin/docs routes stay on the internal network and enforce `BON3_CONTROL_ALLOWED_IPS` plus gateway policy.
- APISIX must strip client-supplied trusted headers before injecting channel/proxy identity.
- Exact proxy hop count, CORS origins, cookie flags, CSRF, SSRF allowlists, upload MIME/size, and log redaction are security boundaries.
- Stage uses production security validation; Swagger may be internal. Production disables Swagger.
- Secrets live in a secret manager/environment injection, never Git, images, frontend bundles, or examples.
- MongoDB production indexes are migrations; Redis is not a source of truth; Metadoc owns storage credentials and retention.

## Quality gate

Run affected targets through Nx:

```bash
pnpm exec nx lint <project>
pnpm exec nx test <project>
pnpm exec nx build <project> --configuration=production --skip-nx-cache
pnpm run e2e:portal         # Playwright: production portal-shell + local Control/Mongo/Redis
pnpm run lighthouse:portal  # Lighthouse CI, mobile and desktop gates
```

pnpm is the only package manager (`packageManager` in `package.json`); new dependency install scripts must be reviewed in `pnpm-workspace.yaml` (`allowBuilds`). Every gate must finish with no errors and no warnings (build, tests, lint, Prettier); run it twice before calling a change done. Laptops have limited memory: run Nx with `--parallel=1`, Jest with `--maxWorkers=2`, and `NODE_OPTIONS=--max-old-space-size=2048`.

Add acceptance/e2e/migration checks when changing auth, storage, proxy, persistence, deployment, or public contracts. Test success, validation, authorization, timeout/unavailable upstream, cleanup, retry/idempotency, localization, widget lifecycle, and rollback as applicable.

Do not weaken lint/test/budget/security rules to make a change pass. Diagnose and fix the source. If an Nx executor hides diagnostics, use the underlying tool only to diagnose and rerun the final gate through Nx.

## Documentation contract

- API/auth change: update Swagger examples, the canonical auth document under `docs/auth`, and the Postman contract where applicable.
- Environment change: update validation, Compose, all three env examples, and operations docs.
- Widget contract change: update widget-kit docs, validator, examples, and runtime compatibility.
- Architecture change: update architecture docs, this file, and the project skill.
- Future work belongs in `docs/roadmap.md`; the root `README.md` describes current behavior.

## Git safety

- Preserve unrelated user changes in a dirty worktree.
- Resolve merge conflicts by preserving both feature intents, then test both contract sides.
- For every implementation task, automatically use [bon3-small-commits](.agents/skills/bon3-small-commits/SKILL.md) to make a focused local commit after each independently verified change and at handoff for any remaining verified edits. This is standing authorization for the active task only. Honor requests to leave changes uncommitted and preserve unrelated staged or unstaged work.
- Never use destructive reset/checkout against broad paths without explicit authorization.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:

- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

@RTK.md

## Code organization and runtime configuration

- Inline Angular component templates and styles are forbidden, including test components. Use adjacent `.html` and `.scss` files via `templateUrl` and `styleUrl`/`styleUrls`; ESLint reports inline metadata as an error.
- Keep small frontend features flat: a feature with one component keeps its TypeScript, template, styles and specs directly in its feature folder. Add `components/<name>/` and folders such as `services/`, `stores/`, `utils/` or `constants/` only when several units need grouping. Never create empty or redundant folders. Types still belong in `types/`. Keep `app.ts`, `app.config.ts`, `app.routes.ts` and `lib.routes.ts` at the root.
- Interfaces, type aliases and enums live in separate `types/<name>.types.ts` files. Specs may declare local types. Pure contract libraries keep declarations in `types/` and runtime constants separately.
- Bare `return;` statements are forbidden, including in tests. Use positive guards or explicit if/else; preserve loop exits, async cleanup and `finally` behavior. A function returning an optional value must explicitly return that value or `undefined` on every path.
- Generic validators, URL/CSRF/error helpers, factories and UI directives belong in the owning library, in their own feature folders. Apps contain application business logic. Remove unused files/functions and avoid pass-through wrappers.
- Browser applications are client-only. Do not add SSR entrypoints, hydration, `@angular/ssr`, `@angular/platform-server` or `PLATFORM_ID`/`isPlatformBrowser` guards. Retain real browser capability detection, native channel support and widget-kit compatibility.
- Deployment configuration has no built-in env/config defaults. Missing or malformed required configuration fails with a clear error. Hosts explicitly provide `CONTROL_CLIENT_RUNTIME`; runtime configuration must load before it is read. Optional user preferences are validated before overriding configured settings.
- Never edit `env/*.env` or `docs/operations/*.env.example` during agent work. Report required variables and obsolete variables to operations instead.
- Use the local commit workflow in the root `AGENTS.md` Git safety section. Push or merge only on explicit request. Merge into `dev` with `--no-ff`. Do not rebase or squash.

## Communications boundary

- Portal communications are user-scoped durable mailboxes; derive owner from the hydrated BFF session and verify the route portal. Conversation IDs are owner-scoped and do not authorize shared rooms or bot business operations.
- Messages, owner cursor and outbox commit atomically on a MongoDB replica set with the reviewed unique indexes. Redis carries wakeups only; replay comes from MongoDB.
- The mounted, authenticated Shell owns one SSE connection per tab when `communications` is enabled. Widgets consume optional host API v1 actions/events; never open widget-local streams or expose provider credentials/internal user references.
- Keep raw SSE outside the API response envelope, global loading and ordinary request queue. Preserve cancellation, heartbeat, session revalidation, bounded backpressure and cursor isolation. Do not delete replay rows or counters without a snapshot/reset protocol.
- Internal notification/agent publishing stays behind `/admin/communications`, control identity, `admin.manage` and internal network restrictions. See `docs/architecture/communications.md` and `docs/operations/communications.md`.

- Communications host capabilities are source-authorized: versioned `widget-chat-*` releases own chat actions/events and `widget-notifications-*` releases own notification actions/events. Validate host-owned `ServiceIntentContext.sourceServiceId` before transport, filter subscriptions by capability, bind identity to one mount and revoke retained host APIs on teardown. Reject missing/unrelated/cross-capability sources and generic proxy attempts to access the mailbox namespace.
