<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm exec nx build`, `pnpm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

# Bon3 Workspace Memory

Use this section before doing another broad repository scan. Keep it aligned
with `AGENTS.md`.

## Agent Skills

- Use the local `angular-developer` skill for Angular 22, routing, signals,
  forms, localization, testing, styling, and CLI decisions. Read only the
  directly relevant reference file from `.agents/skills/angular-developer`.
- Use Nx MCP for workspace/project/target questions. Do not guess unfamiliar Nx
  flags; check Nx docs or `--help`.
- `docs/engineering/agent-guidelines.md` is referenced by workspace rules, but
  it may be missing in this checkout. If missing, report it once and continue
  with this file and `AGENTS.md`.

## Project Map

- `apps/portal-shell`: customer portal for tenant/locale routes like
  `/bon3/fa/dashboard`; renders backend page schemas and hosts remote
  widgets.
- `apps/bon3-control`: NestJS 11 control-plane API for portals, pages,
  menus, widget releases, proxying, auth, and observability. Startup never
  creates business data; all records are managed explicitly through APIs.
- `apps/bon3-control-portal`: Angular admin/control portal for page builder,
  page catalog, portal manager, widget registry, and service/layout management.
- `apps/widget-preview`: development preview host for widgets.
- `libs/platform/core`: shared frontend core for localization, app settings, theme,
  loading, intents, runtime config, pipes, and public utilities.
- `libs/platform/shell`: shell UI/features including menu, admin access, settings,
  and shell layout.
- `libs/platform/portal-runtime`: page layout rendering and widget i18n bridge.
- `libs/platform/widget-runtime`: remote widget script loading, registry, and host
  component. Preserve CORS/SRI/runtime cleanup behavior.
- `libs/platform/widget-contracts`: public contracts for independent remote widgets.
- `libs/control/contracts`: framework-free API/domain contracts. Do not add
  NestJS, Mongoose, persistence schemas, or decorators here.
- `libs/control/client`: typed frontend client for control APIs.
- `libs/control/validators`: shared validation helpers without NestJS coupling.
- `tools/widget-kit`: external widget templates, creation, validation, and
  publishing.
- `tools/workspace-tools`: Nx generators, including internal widget generation.

## Current Architecture Decisions

- Production widgets live in independent repositories. This workspace consumes
  their build artifacts through public contracts and host APIs.
- Widget kit output should include `*.fa.js`, `*.en.js`, `*.manifest.json`, and
  `*.release.json` for each widget.
- Widget IDs use the generated `widget-name-version` format and must stay
  aligned with the manifest version.
- Keep `WidgetReleaseManifest` small for now; expand only for real runtime
  needs.
- The runtime integration point is a browser-loadable custom element/script
  contract, even when the widget project itself is Angular.
- Bon3 Lit elements are used as a UI dependency inside Angular widgets.
- Widget-to-widget communication should use public host APIs such as intents,
  not direct workspace imports.
- The widget kit template ships `AGENTS.md`, `README.md`, skills and
  `check:rules`; widget repositories cannot see this workspace, so update them
  with any host contract or layout change.

## Backend Conventions (bon3-control)

- Feature folders per module, each split into type subfolders (`controller/`,
  `service/`, `repository/`, `dto/`, `helper/`, `spec/`, ...); repositories are abstract classes
  (`x.repository.ts`) with `XRepositoryImpl` in `x.repository.impl.ts`, bound
  via `useClass`. Business rules in services/`*.policy.ts`, thin controllers.
- Inject `Logger`; spec fixtures in `*.test-helpers.ts`; zero ESLint warnings.
- Services (proxy target + access contract) are written only through
  `/admin/services` (`ServicesAdminService`), which orders the two writes; the
  proxy reads targets and contracts, there are no proxy-rule records.

## Portal Layout Rules

- New work should not use fixed `top-left`, `top-right`, and `bottom` slots as
  the source of truth. Use orientation: horizontal widgets can share a row;
  vertical widgets occupy a section.
- Page builder must load the current backend schema before editing, show used
  widgets on the canvas, and make horizontal/vertical placement clear.
- Dashboard hero is static and should exist for every portal; dynamic builder
  content starts after it.
- Page previews in control portal should open in a large modal.
- Both portal-shell and the control portal use the top `GlobalProgressBar` (no
  blocking overlay), and effects that trigger loads run them inside `untracked`.
  HTTP order: `loadingInterceptor` then `requestManagerInterceptor` (shared
  in-flight GETs, max 6 concurrent, newest first, cancel on unsubscribe).
- Widget slots are `@defer (on viewport)` with spinners; check lazy behavior on
  a production build. Schema `padding` is normalized (`"16"` -> `16px`).
- Keep `--shell-bottom-clearance` and iOS safe-area insets when changing layout;
  regular pages use `min-height: calc(100dvh - var(--shell-bottom-clearance))`
  (never plain `100dvh`) and parents must not fix a height. Error-page back
  uses `goBackOrHome`.
- Never add a blocking `<script>` to the shell `index.html`: the widget runtime
  is preloaded and run by `WidgetRuntimePreloader` when idle; list deferred elements
  used in shell templates in `styles.scss` (`:not(:defined)` hidden).
- CSP/clickjacking/CORP headers: `tools/nginx/render-security-headers.sh`
  (SPA) and `bon3-control` `config/security-headers.ts` (API). No inline
  scripts/handlers or `eval`; keep `inlineCritical: false`; add external
  origins via `BON3_CSP_*` env, never by loosening the policy.
- Dependency calls forward the resolved client through
  `observability/client-forwarding.ts`, never browser `X-Forwarded-*`.
- Client caches of per-user BFF responses (menu, service catalog, pages) are
  keyed by `RuntimeConfigService.viewer()`; `PortalAuthService.syncSession`
  (in `portalAuthGuard`) detects widget sign-in/out via the `b3_csrf` cookie.
  KYC changes are server-driven: a change through a service flagged
  `refreshesSession` reissues the token and the readable `b3_viewer` cookie,
  which the session marker includes (`PortalSessionTriggers` also listens to
  `cookieStore`, the `portal.session-changed` intent and tab visibility);
  never poll the session by time.
- KYC denials never fall to `/not-found`: `kyc_required`/`kycGuard` go to
  `kyc-required`; `kyc_level_forbidden` goes to `kyc-level-forbidden`.
- Widget global CSS is scoped by `WidgetStyleScopeService`; fix style bleed in
  the host, never by editing widgets.

## Localization And Direction

- Use `@angular/localize` with XLIFF files.
- Use `LanguageService` plus `TranslatePipe` for text.
- Use `LOCALE_ID` / registered locale data for number and currency formatting.
- Use Jalali-specific pipes/adapters for Persian dates.
- Update document `lang` and `dir` dynamically: `fa` is RTL, `en` is LTR.
- Avoid SSR localization work unless explicitly requested.

## Authorization

- Keep backend and frontend route/menu/DOM access aligned.
- Intended roles:
   - `owner`: `admin.manage`, `pages.read`, `pages.write`, `widgets.write`,
     `intent.publish`
   - `editor`: `pages.read`, `pages.write`, `widgets.write`, `intent.publish`
   - `viewer`: `pages.read`
- Protect page publish/save and widget publish/write paths with permission
  checks.

## Local Development And Verification

- Use `pnpm run start:all` for the full local stack.
- Widget assets are served by the control API under `/assets/widgets`; local dev
  needs CORS for `http://127.0.0.1:4200` and `http://localhost:4200`.
- SRI must match the exact served widget file. Regenerate `.release.json` when
  widget bundles change.
- `apps/bon3-control/.env` is local-only and should stay gitignored.
- Prefer targeted Nx commands:
  `pnpm exec nx lint <project>`,
  `pnpm exec nx test <project>`,
  `pnpm exec nx build <project> --skip-nx-cache`.
- Use `pnpm run widget-kit:features:publish-local` to rebuild/copy local feature
  widget artifacts into `uploads/widgets`.

## Code organization and runtime configuration

- Inline Angular component templates and styles are forbidden, including test components. Use adjacent `.html` and `.scss` files via `templateUrl` and `styleUrl`/`styleUrls`; ESLint reports inline metadata as an error.
- Keep small frontend features flat: a feature with one component keeps its TypeScript, template, styles and specs directly in its feature folder. Add `components/<name>/` and folders such as `services/`, `stores/`, `utils/` or `constants/` only when several units need grouping. Never create empty or redundant folders. Types still belong in `types/`. Keep `app.ts`, `app.config.ts`, `app.routes.ts` and `lib.routes.ts` at the root.
- Interfaces, type aliases and enums live in separate `types/<name>.types.ts` files. Specs may declare local types. Pure contract libraries keep declarations in `types/` and runtime constants separately.
- Bare `return;` statements are forbidden, including in tests. Use positive guards or explicit if/else; preserve loop exits, async cleanup and `finally` behavior. A function returning an optional value must explicitly return that value or `undefined` on every path.
- Generic validators, URL/CSRF/error helpers, factories and UI directives belong in the owning library, in their own feature folders. Apps contain application business logic. Remove unused files/functions and avoid pass-through wrappers.
- Browser applications are client-only. Do not add SSR entrypoints, hydration, `@angular/ssr`, `@angular/platform-server` or `PLATFORM_ID`/`isPlatformBrowser` guards. Retain real browser capability detection, native channel support and widget-kit compatibility.
- Deployment configuration has no built-in env/config defaults. Missing or malformed required configuration fails with a clear error. Hosts explicitly provide `CONTROL_CLIENT_RUNTIME`; runtime configuration must load before it is read. Optional user preferences are validated before overriding configured settings.
- Never edit `env/*.env` or `docs/operations/*.env.example` during agent work. Report required variables and obsolete variables to operations instead.
- Follow the small local commit workflow in `AGENTS.md` for each implementation task. Push or merge only on explicit request. Merge into `dev` only with `--no-ff`. Do not rebase or squash.
