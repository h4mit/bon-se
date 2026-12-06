---
name: bon3-workspace-engineer
description: Safely design, implement, review, debug, document, or productionize changes in the Bon3 Nx workspace. Use for work involving portal-shell, Capacitor native mobile, bon3-control, bon3-control-portal, portal/page/layout authoring, internal or Metapod authentication, authorization/KYC, remote widgets and widget-kit, Metadoc storage, proxy/service registry, Angular/NestJS boundaries, environment/deployment configuration, migrations, production readiness, or repository architecture and documentation.
---

# Bon3 Workspace Engineer

Evolve this portal platform without crossing identity, storage, runtime, or package boundaries. Treat security and external contracts as product behavior, not implementation detail.

## Start every task

1. Read `AGENTS.md` and `../../../docs/engineering/agent-guidelines.md`.
2. Inspect `git status` and preserve unrelated user work.
3. Invoke `nx-workspace` before answering project/target/dependency questions.
4. Invoke `nx-generate` before creating, moving, or removing Nx projects.
5. Invoke `angular-developer` for Angular 22 code and `nestjs-software-engineer` for NestJS code.
6. Trace the complete request path before editing.

```text
route/component/widget
  -> HttpClient/interceptor
  -> guard/pipe/controller
  -> service/facade
  -> repository/adapter
  -> persistence/upstream
  -> error/response mapping
```

State the invariant being protected and make the smallest coherent change.

## Load references selectively

- Read [`references/architecture-invariants.md`](references/architecture-invariants.md) for auth, portal bootstrap, widget, KYC, storage, data ownership, or dependency-boundary work.
- Read [`references/change-checklists.md`](references/change-checklists.md) before implementation, review, merge-conflict resolution, production configuration, or final verification.
- Read `../../../docs/architecture/README.md` for system context and stable decisions.
- Read `../../../docs/auth/authentication-authorization.md` for auth contracts.
- Read `../../../docs/operations/README.md` for production/deployment work.
- Read `../../../docs/roadmap.md` only when planning future work; do not describe roadmap items as implemented.

## Enforce the platform boundaries

- Browser applications call only `bon3-control` through relative `/api` URLs.
- Portal identity belongs to Metapod behind the BFF. Control Portal identity is internal and MongoDB-backed.
- Keep challenge/access/refresh tokens out of browser-visible bodies and storage.
- Keep `/me` separate from OTP verification and call it when the protected portal starts.
- Treat authentication as an optional portal-assigned widget. A portal without it is public.
- Resolve portal/locale/channel dynamically. Resolve the portal slug dynamically.
- Reach object storage only through Metadoc.
- Do not add direct Keycloak, PostgreSQL, MinIO/S3, Kafka, or domain-level Elastic integrations. Observability uses the approved RUM/OTLP -> Collector -> Elastic boundary only.
- Never create business data during startup.
- Preserve the `reference_coordination` MongoDB write-conflict boundary when changing page/widget reference writers or deletion. Keep Metadoc and cache calls outside its transactions; widget deletion payload is durable and resumable.

## Choose the owning layer

| Change | Owner |
| --- | --- |
| HTTP shape/validation | Nest DTO/controller boundary |
| Use-case orchestration | Nest service/facade |
| MongoDB query/update | Owning repository |
| Metapod/Metadoc/upstream call | Integration adapter |
| Framework-free shared shape | `libs/control/contracts` or widget contracts |
| Pure reusable validation | `libs/control/validators` |
| Angular transport | `libs/control/client` / established host service |
| Generic frontend infrastructure | `libs/platform/core` |
| Portal rendering | `libs/platform/portal-runtime` / `libs/platform/shell` |
| Remote widget execution | `libs/platform/widget-runtime` |
| Product-specific login UI | Independent authentication widget repository |

Avoid pass-through abstractions, deep imports, persistence models as contracts, duplicated HTTP wrappers, and frontend-only authorization.

Backend (`bon3-control`) file placement:

- Feature folder per capability (`portal/catalog`, `auth/session`, ...), split into type subfolders: `controller/`, `service/`, `facade/`, `repository/`, `dto/`, `mapper/`, `policy/`, `guard/`, `client/`, `helper/`, `spec/`. Only `*.module.ts` and `schema/` stay at the module root.
- A repository is an abstract class in `x.repository.ts` (the DI token) plus `XRepositoryImpl` in `x.repository.impl.ts`, bound with `useClass`. Inject the abstraction only.
- Business rules go in services or pure `*.policy.ts`; controllers stay thin. Inject `Logger` (never `console` or `new Logger()`). Shared spec fixtures go in `spec/*.test-helpers.ts`.

## Keep components small and independent

Applies when writing code and when reviewing a teammate's change; a violation is a review finding, not a style nit.

- A component does one job. Extract any self-contained part into its own standalone component in the same feature folder: empty/error/loading states, dialogs and drawers, pickers, cards, list rows, and every form section with its own business rules.
- Limits per component: template **≤ 150 lines**, class **≤ 250 lines** (ESLint caps files at 500), styles within the `anyComponentStyle` budget, which is never raised to make a component fit. Crossing a limit means extracting, not compressing markup.
- Illustrations (SVG) belong to the state component that shows them, never inline in a page or layout template.
- The child gets data through `input()`, reports through `output()`, and keeps no copy of the parent's state; shared feature state stays in the feature store.
- Legacy oversized templates (e.g. `page-layout-builder.html`) must not grow: extract the part you change.

Split forms without splitting validation: the parent creates and owns the one typed `FormGroup` (validators, dirty/valid state, submit). Each business section is a child component bound to it, so the parent still validates and submits the whole form:

```ts
@Component({
   selector: 'mcp-page-access-section',
   imports: [ReactiveFormsModule],
   // Reuse the parent's <form [formGroup]>: formGroupName/formControlName
   // inside this template resolve against the parent form.
   viewProviders: [{ provide: ControlContainer, useExisting: FormGroupDirective }],
   template: `<fieldset formGroupName="access">...</fieldset>`,
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageAccessSection {}
```

```html
<form [formGroup]="form" (ngSubmit)="save()">
   <mcp-page-meta-section />
   <mcp-page-access-section />
   <button type="submit" [disabled]="form.invalid">...</button>
</form>
```

A section never creates its own `FormGroup`, submits, or resets the form. A reusable custom control (one value, e.g. a multi-select) implements `ControlValueAccessor` instead.

## Protect sensitive flows

For auth, authorization, channel/domain, proxy, upload, cookie, or session changes:

1. Identify the trust boundary and source of truth.
2. Validate all body/query/param/header input.
3. Test unauthenticated, unauthorized, cross-portal, expired, replay, and unavailable-upstream paths as applicable.
4. Preserve CSRF, secure cookie, CORS, IP allowlist, timeout, response-size, and log-redaction behavior.
5. Return stable error codes and request IDs without upstream secrets or PII.

## Protect widget delivery

- Use the versioned custom-element/browser contract.
- Keep Angular/RxJS/Teyf externalized into the shared runtime.
- Preserve localized artifact resolution, SRI, script deduplication, element verification, multi-instance behavior, and unmount cleanup.
- Keep authentication releases separate from page-slot content releases.
- Enforce the three authentication artifacts and the 100 KiB per-locale bundle limit.
- Embed authentication presentation assets in the widget bundle.

## Enforce native mobile implementation

- Write all native Android application code in Kotlin. Never add or extend Java application code. When a change touches an existing Java implementation, migrate the touched implementation to Kotlin in the same change; Android resource XML remains allowed.
- Build all native iOS screens, states, and reusable views with SwiftUI. Do not construct UI with UIKit or storyboards. UIKit is allowed only as the smallest platform-required Capacitor or lifecycle hosting boundary, and that boundary must host SwiftUI content.
- Apply the same language and UI constraints to native tests, examples, generators, and templates. Review mobile sync/scaffolding output so it cannot silently restore Java or UIKit UI.
- Treat existing Java application code and UIKit-built UI as migration debt: do not grow it, and migrate any portion touched by the current task.

Native receipt export stays Teyf-owned: the `TeyfReceipt` Capacitor plugin accepts bounded PNG/text only, saves through Photos add-only or Android MediaStore/system picker, and opens the system share sheet. Never pass URLs, credentials or user identities to it, or report native persistence from a browser blob download. See `docs/operations/README.md` for the coordinated app/Teyf rollout.

Native widget state is a separate Host capability: remote widgets use only
`device.storage.*`; `ServiceIntentContext.sourceServiceId` selects the
owner/read-only policy and `PortalAuthService.profile` supplies the user scope.
Never accept either identity from widget payloads or add a native-to-web
fallback. Keep Android storage in Kotlin with AES-GCM/Keystore and iOS storage
in Swift with Keychain, bounded and free of sensitive logging. The canonical
contract is `docs/architecture/widget-secure-storage.md`.

## Keep the palette token contract in step with Teyf

- The colour tokens are one contract shared by Portal Shell, widgets and Teyf: `BON3_BRAND_TOKENS` and `DARK_MODE_TOKENS` (`libs/platform/core`), the control portal brandbook (`portal-manager/utils/portal-brandbook.ts`), and Teyf's shared token definitions and `provideTayf`. Add or rename a token on every side in one change; Teyf maps it to `--teyf-*`.
- Every token has a Persian "where it is used" note in `portal-manager/utils/portal-token-descriptions.ts` (shown in the palette editor, and checked by its spec for every default token) and a row in the widget-kit `bon3-widget-developer` skill table. Update both with the token.
- Dark mode replaces surface, text and border tokens and inverts the neutral scale; brand and status palettes (primary … success, each `-50` … `-900`) stay the same. Fixed white and black are `--text-on-primary` and `--color-scrim`, identical in both modes.
- The palette editor exports the active palette as JSON (`{ palette, tokens }`, sorted) for designers and other repositories.
- Naming: a theme is the light/dark/system mode (`data-theme`); a palette is a brand colour set (`data-palette`). Say palette in UI, docs and new code; the stored `themes` / `defaultTheme` fields keep their API names.

## Upgrade Teyf

Bon3 ships Teyf to every deployed widget (`Bon3WidgetRuntime.modules.teyf`), so upgrading it here upgrades widgets; only new Teyf APIs need widget changes. Widget-kit pins the same version, never newer than Bon3.

1. Set `@teyf/angular` and `@teyf/design-system` to the same exact version in the root `package.json`, and the `@teyf/angular` peer range in `libs/platform/portal-runtime/package.json` (`^<version>`); `pnpm install`. Find leftovers with `grep -rn '"@teyf' --include=package.json apps libs`.
2. In `pnpm-lock.yaml` both `@teyf/*` entries keep only `integrity`. Delete any `tarball: https://repo.fam724.ir/repository/npm-hosted/...` line: CI resolves through `npm-group` and fails with `ERR_PNPM_TARBALL_URL_MISMATCH`. Confirm the hash with `pnpm view @teyf/angular@<version> dist --json --registry=https://repo.fam724.ir/repository/npm-group/`. `pnpm run check:lockfile` (also in `verify` and the pre-commit hook for `pnpm-lock.yaml`) rejects any npm-hosted tarball URL; never bypass it.
3. Keep `minimumReleaseAgeExclude: ['@teyf/*']` in `pnpm-workspace.yaml` so a release younger than pnpm's minimum age installs.
4. `pnpm install --frozen-lockfile`, then lint/test/build the projects that render Teyf (`portal-shell`, `shell`, `portal-runtime`, `widget-runtime`, `bon3-control-portal`).
5. Sync `tools/widget-kit/angular-routing-template` from widget-kit `main` with `git subtree pull --prefix=tools/widget-kit/angular-routing-template widget-kit-remote main --squash` once the kit has the same version.

## Keep portal navigation cheap

A page switch must not wait on requests whose answer did not change; every serial request before `pushState` is visible delay.

- Guards on `canActivateChild` run once per activated child route (twice for `:pagePath/**`) on every navigation. Anything they load (theme preference, runtime config) is cached per viewer (`RuntimeConfigService.viewer()`), never refetched per navigation. Session checks stay per navigation and use `PortalAuthService`'s session marker.
- `Bon3PageService.rendered` hands the page `portalPageAccessGuard` fetched to the `PageLayout` of the same navigation (one use, 3 s, same path/channel/viewer, dropped on `refresh()`). Do not add a second fetch of the same page; access errors are never handed over.
- Shell navigation compares a tap with `router.currentNavigation()` while a navigation runs; `router.url` is still the previous page until it ends.
- Background requests (session refresh, preference loads) set `SKIP_SUCCESS_TOAST` and `SKIP_ERROR_TOAST`; `apiResponseInterceptor` otherwise toasts any successful mutation.
- Measure page switches in the browser (requests before `pushState`, frames with only a spinner, layout shifts) before and after a change; unit tests do not show the jank.

## Keep the page action bar a host feature

- The action bar (`schema.actionBar`) is rendered by `PageActionBar` in `libs/platform/portal-runtime` on Teyf `app-header`; the control portal edits it in `page-action-bar-preview` (a live copy with the same 64px / 24px logo (as tall as the portal logo) / 40px shortcut metrics) and its dialogs. Keep both sides visually in step.
- The logo and both shortcuts may be an image or a `.lottie` (`iconType`). Lottie loads through `LogoAnimationLoader` only when shown, keeps the animation's own aspect ratio, honours reduced motion and replays every `replayIntervalSeconds` while the tab is visible.
- A shortcut badge (`count` or `dot`) has two sources. `intent`: widgets send `portal.action-bar.badge` `{ key, value }` (`WIDGET_HOST_INTENTS.actionBarBadge`); `ActionBarBadges` is created by the shell at start-up, validates the payload and keeps values per viewer. `service`: one GET field through the BFF, read on show, on tab return and at most every `ACTION_BAR_BADGE_MIN_REFRESH_SECONDS`, silently (no toast, no progress bar).
- Proxy authorization: besides widget assignment, `ProxyAccessService` allows **GET of the exact service path** a published, live page's action-bar badge reads (`actionBarProxyAccess`, `helper/portal-proxy-access.utils.ts`), with the page audience and KYC rules. Never widen it to other methods or paths.
- Badge key/path/field rules live in `libs/control/validators` (`action-bar-badge.ts`) and are shared by the DTO, the builder and the runtime. A change to the intent or payload is a widget contract change: update `libs/platform/widget-contracts`, the widget-kit `AGENTS.md` and its `bon3-widget-developer` skill.

## Verify through Nx

Determine affected projects from the graph, then run:

```bash
pnpm exec nx run-many -t lint -p <project>
pnpm exec nx test <project>
pnpm exec nx build <project> --configuration=production --skip-nx-cache
pnpm run verify             # whole workspace: prettier, eslint (zero warnings), tsc
pnpm run e2e:portal         # Playwright on the production portal-shell build
pnpm run lighthouse:portal  # Lighthouse CI, mobile and desktop
```

Toolchain: Angular 22, Nx 23, TypeScript 6 (`strict`, `esModuleInterop`), ESLint 10 and pnpm 12. Components are `ChangeDetectionStrategy.OnPush` (explicit, lint-enforced; never `Eager`) with signal state; `HttpClient` uses the `fetch` backend. Builds, tests, lint and Prettier must finish with no warnings, and budgets are only changed with measured evidence. Run heavy targets sequentially (`--parallel=1`, Jest `--maxWorkers=2`) so a laptop does not run out of memory.

Lint is a zero-warning gate: every lint target runs with `--max-warnings=0`, so treat a warning as a failure and fix its cause (type it, split the file, move logic to the right layer). `any`, non-null `!`, `console.log`, `alert` and files over 500 lines are errors outside specs. `tools/widget-kit/angular-routing-template` is a widget-kit subtree: pull it from `widget-kit-remote` before changing it and lint it with its own config.

Add acceptance/e2e/migration/widget-kit checks in proportion to risk. If Nx hides a diagnostic, use the underlying tool only to identify the failure, fix it, and rerun the final target through Nx.

Never weaken a lint, test, security, validation, SRI, or bundle-size rule to get green output.

## Keep contracts and docs synchronized

- API/auth changes: Swagger examples, canonical domain documentation under `docs/`, tests, and Postman contract.
- Environment changes: validator, Compose, all environment examples, and operations docs.
- Widget changes: contract, template validator, runtime compatibility, and widget-kit docs.
- Architecture changes: architecture docs, `AGENTS.md`, and this skill.
- Future work: `docs/roadmap.md`; the root `README.md` must describe only implemented behavior.
- Keep the complete project overview in the root `README.md`; keep every other repository `README.md` under `docs/` unless a tool strictly requires colocated documentation.

## Finish with an evidence-based handoff

Report:

- behavior and invariant preserved;
- files/contracts changed;
- lint/test/build/acceptance results;
- migration, rollout, rollback, or external-team dependency;
- unresolved production risk.

Do not push, publish, deploy, rotate secrets, or modify external systems unless the user explicitly asks.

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

- Authorize communications capabilities by the mounted, host-owned release ID: only versioned `widget-chat-*` sources receive chat events/actions, and `widget-notifications-*` sources receive notification events/actions. Check `ServiceIntentContext.sourceServiceId` in every handler before transport. Reject other/missing sources, cross-capability subscriptions and commands, spoofed payload sources, and retained host references after unmount. The shared policy is in `libs/platform/widget-contracts/src/lib/policy/communications.policy.ts`; backend session/owner checks remain authoritative.
