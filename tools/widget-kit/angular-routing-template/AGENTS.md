# Bon3 widget: rules for agents and developers

This repository builds one **remote widget** that Portal Shell loads at runtime.
It is not an application: the portal owns the page, the URL, the session, the
theme and the layout. Read this file before changing anything; it lists what
Bon3 guarantees and what it forbids.

**You cannot see the Bon3 source code and must not depend on it.** Widgets
live in their own repositories; everything a widget needs to know is in this
file, in `docs/` and in `projects/widget/src/lib/widget-contract.ts`. If a rule
is missing here, ask the Bon3 team instead of guessing from the portal.

Rules marked **[checked]** fail `pnpm run build` through
`scripts/check-metabase-rules.mjs`. The rest are review rules.

## 1. What runs where

- The widget is an Angular custom element (`elementTag` in
  `widget.manifest.json`, always `mbw-*`). Portal Shell finds it by that tag.
- Angular, RxJS, Angular forms and Teyf are **not** in the bundle. Production
  builds use the versioned shared runtime `metabase-angular@2.0.0`, loaded once
  by the portal. `pnpm run dev` resolves them locally.
- Use Teyf through its standalone Angular adapters: each component lists the
  ones it renders, e.g. `imports: [TeyfButton]` from `@teyf/angular/button`.
  Adapter implementations and Teyf components are lazy chunks of the shared
  runtime; neither is embedded in the widget bundle. The build defers the
  widget factory until its adapter classes and components are available.
  Angular template typing still uses the installed adapters. The page uses
  the Teyf version Bon3 ships: keep
  `@teyf/design-system` and `@teyf/angular` on one exact version that is not
  newer than Bon3's. Never import the `@teyf/design-system` root.
- Bootstrap waits for its requested Teyf chunks before defining the widget tag.
  The runtime exposes `MetaBaseWidgets.ready[widgetId]` for the host's bounded wait and
  error handling. Keep this in template infrastructure; pages only import
  their adapters. Failed downloads must not produce a partially mounted widget.
- The host page provides Teyf's page theme (`@teyf/design-system/styles/theme.css`):
  Teyf tokens follow the portal's palette tokens (`--color-*`), so palette and
  theme (light/dark) changes reach the widget's Teyf components without a
  rebuild. Do not define Teyf or palette tokens in the widget.
- Teyf utility classes (`d-flex`, `gap-2`, `ms-3`, `text-center`, ...) are
  scoped to the widget element in `src/styles.scss`. Production keeps only the
  ones written literally in widget sources, so never build utility class names
  from strings at runtime.
- The host writes three DOM properties on the element:
   - `widgetContext`: `locale`, `dir`, `portalName`, `channel`, `theme`
     (`name` + `tokens`), `host`;
   - `widgetConfig`: per-slot configuration from the page/release schema, always
     with `initialRoute` (the host route below the page) for routing widgets;
   - `widgetHost`: the only way to reach the portal (see section 5).
- The widget renders in the **light DOM of the portal page** (Teyf components
  use their own shadow DOM). Everything the widget puts in `<head>` or on
  `document` is shared with the portal and with other widgets.
- Slots are lazy: the shell mounts a widget when its slot enters the viewport,
  possibly long after page load. Several instances of one widget can exist.
  Never assume a single instance or an immediate mount.

## 2. Layout and CSS

The portal is mobile-first. On phones it draws a fixed bottom navigation over
the content.

1. **Size to the space the shell leaves, not to the viewport. [checked]**
   The shell exposes `--shell-bottom-clearance` (about 86px plus the device
   safe area on phones; `0px` on desktop and standalone pages). A widget that
   fills the screen uses

   ```css
   min-height: calc(100dvh - var(--shell-bottom-clearance, 0px));
   ```

   The template already provides this as `.mbw-fill-screen` and
   `--mbw-available-height`. A raw `100dvh`/`100vh` makes the whole portal
   scroll by the difference; `95dvh - 6rem` style formulas do the same on small
   phones. Do not add your own bottom padding for the navigation.

2. **No global CSS. [checked]** The widget stylesheet is injected into the
   portal `<head>` and the portal page is not yours. Never style `html`,
   `body`, `:root` or an unscoped `*`. `src/styles.scss` may only contain rules
   starting with `#{$mbw-widget-tag}`: the widget's own custom element, whose tag
   Vite injects from `elementTag` in `widget.manifest.json`. (The Angular
   component selector `mbw-widget-root` is never in the DOM, so it cannot be
   used as a scope.) Put everything else in component styles
   (Angular emulated encapsulation), each in a sibling `.scss` file referenced
   with `styleUrl`. The host is a safety net, not a licence:
   it disables the sheet while no instance is mounted and rewrites those
   selectors to the widget element, but code must not depend on that.
3. `position: fixed` elements sit above the page and under the navigation
   unless offset. If you need one, add `bottom: calc(var(--shell-bottom-clearance, 0px) + <gap>)`
   and respect `env(safe-area-inset-top)` at the top (iPhone Dynamic Island).
   A header pinned to the top with `inset-block-start: env(safe-area-inset-top, 0px)`
   and `max-height: calc(var(--mbw-available-height) - env(safe-area-inset-top, 0px))`
   cannot reach the navigation, so the rules check accepts it.
   Prefer the Teyf overlay components (`teyf-drawer`, `teyf-alert`) over
   hand-made ones, and check them against the preview bottom bar.
4. Do not scroll or lock `window`/`body`, and avoid nested scroll areas taller
   than the visible area; they trap touch scrolling on iOS.
5. Direction and language come from `widgetContext` (`fa` is RTL, `en` is LTR).
   Use logical properties (`margin-inline-start`, `inset-inline`, `text-align: start`).
6. Colors come from the portal's Bon3 colour tokens (`--color-primary`,
   `--color-surface`, `--surface-secondary`, `--text-primary`,
   `--text-secondary`, `--color-border`, ...), never from `--teyf-color-*`;
   they follow the portal palette and light/dark mode. Spacing, radii and type
   come from Teyf (`--teyf-spacing-*`, `--teyf-borders-radius-*`,
   `--teyf-typography-*`) and the font is `--app-font-family`. No raw colours,
   no light-only values, and never define or override `--color-*`, `--teyf-*`
   or `--sl-*`. The token table (which token for which job, the same text the
   control portal shows next to each palette token) is in the
   `metabase-widget-developer` skill. Palette tints `-50` … `-200` stay light in
   widget styles (Teyf darkens them only inside its components), so tinted
   backgrounds come from Teyf components.
   The widget has **no background**: the root, pages and layout containers never
   set `background`; the portal draws the page colour. Only component surfaces
   (cards, rows) may, from the tokens.
   Page headers and action footers are `teyf-app-header` and `teyf-app-footer`
   (`@teyf/angular/app-header`, `@teyf/angular/app-footer`), never hand-made.
   Dates are shown with the `teyfJalali` pipe or `formatJalali` from
   `@teyf/angular/jalali-date` (Jalali, Persian digits); never
   `toLocaleDateString`, `DatePipe` or a date library.
7. The shell already removes the mobile tap highlight; do not re-enable it.
   Respect `prefers-reduced-motion`.

## 3. Navigation

- The widget has its own router with an in-memory location strategy. The
  browser URL belongs to the portal. **Never** use `window.location`,
  `location.href/assign/replace` or `history.*`. **[checked]**
- Routing widgets emit `widget-route-change` (`detail.route`) when the user
  navigates inside the widget; the shell mirrors it into the portal URL. Only a
  successful `NavigationEnd` emits it (the template already does).
- To leave the widget (for example to the dashboard) dispatch
  `widget-event` with `{ type: 'navigate', route: '/dashboard' }`.
- Fatal load/mount/runtime failures use `widget-event` with `{ type: 'error' }`;
  handled HTTP errors must be shown by the widget itself (the template's
  `WidgetErrorFeedbackService`).

## 4. Network and security

- The browser talks **only to Bon3 Control**, through **relative `/api`**
  URLs. Absolute `http(s)://` URLs are rejected. **[checked]** No direct calls to
  Metapod, Keycloak, Metadoc/MinIO, Kafka, Elastic or any team backend in
  production (`proxy.conf.json` is a dev-only shortcut and never ships).
  `widgetDevAuthInterceptor` (`.env.local`'s `VITE_DEV_BEARER_TOKEN`) is the
  same kind of dev-only shortcut, gated by `import.meta.env.DEV` in
  `main.ts`, for team backends behind that proxy that still expect a bearer
  token; it never builds into a production bundle.
- Calls to other services go through `widgetHost.request({ serviceKey, version, path, ... })`.
  Control checks that the service is assigned to a published widget, method,
  path, KYC level, timeout and response size. The destination remains the
  final authorization boundary; hiding UI is not security.
- Never store or log access/refresh tokens, challenge IDs, OTPs or passwords in
  storage, DOM, URLs or logs. **[checked]** for storage keys. Avoid
  `localStorage`/`sessionStorage`/cookies altogether (they are per profile and
  shared with the portal origin).
- No `eval`, `new Function`, `document.write`. **[checked]** Do not use
  `innerHTML` with dynamic data.
- The portal enforces a Content-Security-Policy: `script-src 'self'` with no
  inline scripts, inline event attributes (`onclick="..."`), `javascript:` URLs
  or string timers, and `frame-ancestors 'self'`. Styles, images and fonts may
  be inline/`data:`. Load assets from the widget artifact origin only; a
  browser `fetch`, image or iframe on any other origin is blocked unless the
  portal operator allow-lists it, so call services through `widgetHost.request`.
- Every Bon3 response is an envelope: Success: Bon3 does not touch it. The backend's own response reaches the widget as it is, so read the field that endpoint sends. Failure: Bon3 rewrites it to a real non-2xx status with { success: false, statusCode, message: { fa, en }, code?, meta: { requestId } }. The template interceptor maps that (and legacy errorDetail/error bodies) to HttpErrorResponse; show message[locale], keep meta.requestId for support. The backend's code (and Metapod's numeric code in sign-in flows) is kept in code, and field issues arrive in details.upstream.validation; do not add your own business checks on top. Error texts the widget writes are plain and never name internal pieces (proxy, Metapod, token, service). Use SKIP_WIDGET_API_ERROR only to read the raw envelope.
- Mutations that must not repeat carry an `idempotencyKey`.
- KYC can hide or forbid content: a widget can be denied (`kyc_required`,
  `kyc_level_forbidden`) and its menu entry can disappear. Do not assume access.

## 5. Host API (`widgetHost`)

```ts
widgetHost.version; // '1'
widgetHost.execute({ action, payload }); // portal intents, e.g. 'portal.theme.set'
widgetHost.request({
   serviceKey,
   version,
   path,
   method,
   query,
   body,
   idempotencyKey
});
widgetHost.subscribe(action, callback); // returns an unsubscribe function
```

Host intents widgets may send with `execute`: `portal.session-changed` (the
widget signed in or completed KYC) and `portal.action-bar.badge` with
`{ key, value }`, where `value` is a count ≥ 0 or `true`/`false`, to set the
badge of a page header shortcut configured in Control with that key (see the
`metabase-widget-developer` skill).

Every backend call goes through Bon3. Today widgets call team backends with
`HttpClient` and relative `/api/<serviceKey>/<version>/...` URLs (section 4);
the target is `widgetHost.request`, which runs on the host's HttpClient so the
interceptors live in Bon3. Keep a backend's calls in one service class so
the switch stays local.

**Optional communications stream.** When the portal enables `communications`
and the viewer is signed in, the host shares one SSE connection and publishes
its events as `portal.communication.event.v1`. Only mounted releases named
`widget-chat-<semver>` (actions `portal.chat.messages.v1`, `portal.chat.send.v1`;
event `chat.message.created`) and `widget-notifications-<semver>` (actions
`portal.notifications.list.v1`, `portal.notifications.read.v1`; events
`notification.created`, `notification.read`) may use it; others get
`communication_source_forbidden`. Events are
`{ version: 1, id, cursor, type, occurredAt, data }`. Never open your own
`EventSource`/streaming `fetch`, and use the stream only when the backend
contract defines push delivery. The `metabase-widget-developer` skill shows the
exact usage.

Widgets talk to each other only through intents on this API, never by importing
another widget or workspace internals. Use `WidgetThemeService` to read/change
the palette and the light/dark/system mode (`mode()`, `resolvedMode()`,
`setMode()`); never hard-code light-only colours. Receipts are `<teyf-receipt>`: Teyf creates, saves and shares
the receipt image and text (in the Capacitor app through the host `TeyfReceipt` plugin, to Photos/Gallery);
never build that in the widget.

Authentication widgets use the versioned `portal.auth.biometric.*.v1` intents
from `widget-contract.ts`. Query `status` before showing the button. After a
complete username/password + OTP login, pass the credentials entered in that
flow once to `enable`; the host stores them behind native biometrics. For later
logins call `login` and continue with the existing OTP screen when the first
result has `status: 'otp_required'`. Recovered credentials never return to the
widget. Call `forget` after password change/reset and for “log out and forget
this device”. The host accepts these intents only from the currently mounted
authentication widget and unregisters them on unmount. Approved versioned
`widget-profile-*` releases use the separate
`portal.content.biometric.{status|enable|forget}.v1` settings contract; it has
no login action and is not available to other content widgets. Never call a
Capacitor plugin directly from widget code.

A KYC or identity change made through a service that the operator flagged as
session-changing (`refreshesSession`) is applied by the host on its own: the
BFF reissues the user's token and the portal reloads its menus, services and
page, remounting widgets for the new level. A widget may also tell the host
right after such a change, e.g. when the service is not flagged:

```ts
await widgetHost.execute({ action: 'portal.session-changed' });
```

The host ends `subscribe()` subscriptions when it unmounts the widget and keeps
one `widgetHost` object per mount, so compare by identity only if you need to.

## 6. Lifecycle

- `customElements.define` must be guarded (the script can be evaluated once per
  URL but the guard keeps hot reload and re-registration safe).
- Clean up on destroy: subscriptions, timers, `subscribe()` callbacks, listeners.
  The host removes the element on unmount; it does not clean your globals.
- Do not rely on global state between instances or across page visits. The
  global stylesheet is disabled when the last instance unmounts and enabled
  again on the next mount.
- Keep `metabase-widget-style-<globalName>` as the style id: the host uses that
  prefix to manage the stylesheet (the build plugin already sets it).

## 7. Localization

- Persian is the source language; English targets live in
  `src/locale/messages.en.xlf`. Use stable ids:
  `$localize` with `:@@widget.area.name:متن`. The build fails when an English
  translation is missing.
- Two bundles are produced (`fa`, `en`); the portal picks one from
  `widgetContext.locale`. Do not load languages at runtime.

## 8. Build, size and release

- Artifacts: `<widget-id>.fa.js`, `<widget-id>.en.js`, `<widget-id>.release.json`.
  `widget.manifest.json` is build input, not a fourth artifact.
- `widgetId` is generated as `<widget-name>-<version>` and must match the
  manifest `version`. Bump with `node scripts/publish-widget.mjs bump patch|minor|major`;
  never edit one without the other. Publish a new version instead of
  overwriting a released one: the SRI hash is tied to the exact served file.
- Every artifact is served with SRI. If a bundle changes, its `.release.json`
  hash changes; regenerate, never hand-edit.
- `authentication` widgets: exactly the three artifacts above; a **100 KiB**
  production target per localized bundle (larger is a warning today, the upload
  ceiling is 20 MiB); images/fonts/animations must be embedded in the bundle
  (no separate release files, no MinIO paths at runtime). They own the routes
  `intro`, `login`, `otp`, `register`, `forgot-password`, read
  `widgetConfig.initialRoute` and `widgetConfig.presentation`, and use the
  portal auth endpoints under `/api/auth/portal/*`. They never expose tokens.
  They are assigned in Portal Management, not in page slots.
- Images in `public/` referenced as `assets/...` (or `/assets/...`) in
  templates and styles are embedded as data URLs. Use a plain
  `<img src="assets/x.png" width="..." height="..." alt="...">`; do not use
  `NgOptimizedImage` (`ngSrc`), which rejects data URLs (NG02952) and stops
  the rest of the template from rendering in development.
- `content` widgets are assigned to page slots and must be independent of the
  portal auth flow.
- Do not add Lit or Shoelace to `dependencies` **[checked]**; Teyf owns them.
  `@angular/compiler` is build-time only.
- Import only what the shared runtime provides, otherwise the package is bundled
  and duplicated **[checked]**: `@angular/common`, `@angular/common/http`,
  `@angular/core`, `@angular/core/rxjs-interop`, `@angular/elements`,
  `@angular/forms` (Reactive and template-driven forms, and Teyf's form
  adapters), `@angular/forms/signals` (Signal Forms), `@angular/localize/init`,
  `@angular/platform-browser`, `@angular/router`, `rxjs`, `rxjs/operators`, plus
  Teyf entries `@teyf/angular/<name>` (component adapters, `jalali-date`,
  `dialogs`) **[checked]**. No
  `@teyf/design-system` root or raw component subpaths, no
  `@angular/animations`, `@angular/cdk`, Material or Shoelace imports.

## 9. Known browser issues

- **WebOTP on desktop Brave 1.95.101 to 1.95.103 (Chromium 153):** OTP pages
  that call `navigator.credentials.get({ otp })` (Teyf `teyf-otp-input` does)
  crash the tab with `RESULT_CODE_KILLED_BAD_MESSAGE`. Upstream fix is in
  Brave 1.95.104. Do not work around it in widget code; tell users to update.
- `dvh` follows the visible viewport (mobile URL bar). Test on a real device or
  with mobile emulation at 375x667 and 412x915.

## 10. Angular 22 conventions

Use the `angular-developer` skill (`.agents/skills/angular-developer`) for any
Angular question. The rules this repository already follows:

- Standalone components only; no NgModules **[checked]**; no `zone.js`
  **[checked]**: the app is zoneless (`provideZonelessChangeDetection()`).
- Signal-first: `signal`, `computed`, `linkedSignal`, `input()`, `output()`,
  `model()`, `viewChild()`, `inject()`. Keep writable signals private and expose
  read-only ones. `effect()` only for side effects (for example syncing a host
  input); derive state with `computed()`. Decorator inputs/outputs and legacy
  `*ngIf`/`*ngFor` are reported as warnings.
- `ChangeDetectionStrategy.OnPush` (Angular 22's default, still written
  explicitly; lint enforces it; never `Eager`) and built-in control flow (`@if`,
  `@for`, `@switch`, `@defer`).
- HttpClient uses Angular 22's `fetch` backend; `withXhr()` only for upload
  progress.
- TypeScript 6 `strict` plus `noUncheckedIndexedAccess`; ESLint is type-aware
  and zero-warning. Fix findings instead of disabling rules.
- RxJS only at async boundaries; `toSignal()` for UI state and
  `takeUntilDestroyed()` for subscriptions.
- Lazy routes with `loadComponent`; the widget router is isolated from the host.
- Strict templates. Teyf tags are typed by their `@teyf/angular` adapters, so
  `CUSTOM_ELEMENTS_SCHEMA` is not needed (warned **[checked]**); narrow
  web-component events from `Event` to a typed `CustomEvent` in code.
- Do not import portal or workspace internals; there is nothing to import.

## 11. Workflow and definition of done

```bash
pnpm install
pnpm run dev            # preview with a stand-in portal bottom navigation
pnpm run verify:kit     # kit-owned files, dependencies, lockfile (as in CI)
pnpm run ts-check
pnpm run lint
pnpm test
pnpm run check:rules    # Bon3 contract checks (also part of build)
pnpm run build          # check:rules + ng build + vite + localize + validate + size + pack
pnpm run e2e            # Playwright on the dev preview (Chromium, Firefox, WebKit)
pnpm run lighthouse     # Lighthouse CI: accessibility and best practices >= 95
```

pnpm is the only package manager (`packageManager` in `package.json`); new
dependency install scripts must be reviewed in `pnpm-workspace.yaml`.
Registry packages resolve through Nexus `npm-group`, as configured in `.npmrc`.
The dependency gate rejects pinned `npm-hosted` tarball URLs before CI
installs packages. When repairing a stale URL, compare its package version and
integrity with `npm-group` metadata and preserve the integrity hash; see
`docs/README.md` (Registry and lockfile).

### Kit-owned files and the merge request gate

Files the kit owns are identical to widget-kit: the gate and build
configuration (`vite.config.ts`, `eslint.config.mjs`, `tsconfig*.json`,
`playwright.config.ts`, `lighthouserc.cjs`, `.prettierrc`, `.prettierignore`,
`.npmrc`, `.gitattributes`, `pnpm-workspace.yaml`, `.husky/`,
`.lintstagedrc.mjs`, `commitlint.config.mjs`, `.gitlab-ci.yml`), `scripts/`
(the kit's scripts), the kit specs and dev bootstrap in `src/` (`test-setup`,
`metabase-rules.spec.ts`, `dependency-boundary.spec.ts`, preview shell and
theme host, memory location strategy, `vite-main.ts`, `assets.d.ts`), the host
contract (`widget-contract.ts`, `widget-theme.service.ts`,
`widget-dev-auth.interceptor.ts`), `certificates/`, the skills and this file.
The full list is `KIT_OWNED` in `scripts/verify-kit-files.mjs`. They change
only by merging widget-kit main (`git merge upstream/main`); propose a change
in widget-kit instead of editing them in a widget.

A widget keeps everything else, and these extension points:

- `eslint.widget.mjs`: an array of flat config objects appended to the kit
  config. It may add rules and raise severities; weakening a kit rule (lower
  severity or other options) fails the gate.
- `src/widget-test-setup.ts`: widget-wide Vitest setup (see below).
- `e2e/lighthouse-routes.json`: the preview routes Lighthouse audits, e.g.
  `["/", "/history"]`.
- `proxy.local.conf.json` (gitignored): a personal dev proxy that replaces
  `proxy.conf.json`.

`package.json` belongs to the widget, but the kit's scripts and the
specifiers of the kit's dependencies stay the kit's, and `pnpm-lock.yaml`
resolves those packages to the kit's versions: the shared runtime is built
with them. The manifest `runtime` is the kit's, `.gitignore` keeps every kit
entry, files it ignores are not tracked, and text files use LF.

`pnpm run verify:kit` runs these checks locally against `upstream/main` (or
`WIDGET_KIT_REF`). In GitLab every widget runs the kit's pipeline
(`.gitlab-ci.yml@meta/widgets/widget-kit:main`) on merge requests and on pushes:
`policy` (kit files, dependencies, lockfile), `quality` (ts-check, lint,
Prettier, Bon3 rules, unit tests), `build` (production build, validation,
packing) and the informational `kit up to date`. A merge request is reviewed
and merged only with a green pipeline. Playwright and Lighthouse need browsers
the CI image does not have, so `pnpm run e2e` and `pnpm run lighthouse` stay
part of the local definition of done below.

`pnpm test` runs Vitest with `src/test-setup.ts`, which initializes Angular's
TestBed; specs can use `TestBed.createComponent` and `TestBed.inject` directly.
That file belongs to the kit; put widget-wide test setup (for example stubs
for browser APIs jsdom lacks) in `src/widget-test-setup.ts`, which runs after
it when present.

Before finishing any change:

1. `pnpm run verify:kit`, `pnpm run ts-check`, `pnpm run lint`, `pnpm test`,
   `pnpm run prettier:check`, `pnpm run build`, `pnpm run e2e` and
   `pnpm run lighthouse` pass with no errors and no warnings, twice.
2. New user-facing text has a Persian source and an English target.
3. The widget was viewed at 375x667 and 412x915 with the preview bottom bar:
   nothing hidden under it, no needless scroll, RTL and LTR both fine. Pages
   without the bar exist too: set `isFullBleed="true"` on the widget element in
   `index.html` to preview that case (dev only).
4. No warning from `check:rules` was ignored without a reason in the PR.
5. `docs/`, this file and the README were updated if behavior changed.
6. Commit with Conventional Commits; never commit `.env.release` or any other
   secret.

Layout of the repository: `projects/widget/src/lib` (widget code, routes,
services, contracts), `src/` (Vite/dev bootstrap, `styles.scss`, preview
host and preview shell), `scripts/` (localize, validate, publish, rules check), `dist/` and
`release/` (generated, ignored).

Skills for AI agents live in `.agents/skills/` and `.claude/skills/`
(identical copies; the checker enforces it): `metabase-widget-developer` for the
Bon3 contract and `angular-developer` for Angular.
