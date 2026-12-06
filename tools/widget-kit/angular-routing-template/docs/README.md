# Angular Routing Widget Template

Angular 22 workspace for a routable Bon3 remote widget.

## Independent login widgets

In a fresh fork, pick a unique widget name and choose `authentication` when initializing the repository.

```sh
pnpm run init
pnpm install
pnpm run dev
```

Set `VITE_PREVIEW_PORTAL_NAME` in the widget's ignored `.env.local` to the name of a portal configured in your development BFF. The Vite `/api` proxy must point to that BFF. Serve the shared runtime from `public/widget-runtime/` or set `WIDGET_DEV_RUNTIME_TARGET` to your local Portal Shell origin. The generated starter includes login, a five-digit OTP, registration and password recovery. Each team owns its screens, identifiers, release versions and translations.

After OTP verification, call the mounted host with `WIDGET_AUTH_SESSION_ACTIONS.current`. The host checks the BFF session and returns `[{ token }]`; `token` is null for a visitor. A verified session gets a random display reference scoped to this tab and portal. `rotate` replaces that reference. `signOut` asks the BFF to revoke the matching portal session. All three actions take no payload. Treat the reference as opaque and keep it out of API calls and storage. The BFF holds the Keycloak credentials. On the portal dashboard, open **Session display reference** to see the current value.

## Projects

- `widget`: publishable Angular library under `projects/widget`.
- `widget-artifact`: Angular application bootstrap that registers the library
  component as a custom element.
- Vite packages the bootstrap as the single IIFE artifact expected by the
  portal runtime.

The widget is standalone, zoneless, and signal-first. Its Angular router is
isolated from the host router. Internal routes are exposed as clean child paths
such as `/bon3/fa/payments/detail`; no hash, widget name, or widget ID is
added to the browser URL.

The host reports its route in `widgetConfig.initialRoute`. The widget navigates
on mount and whenever that route changes. Context updates (theme, permissions)
and replaced config objects with the same route keep the current page, so they
do not cancel its pending requests. The host mirrors only the decoded path of
`widget-route-change`, so the comparison ignores the query and fragment unless
the host route sets them (`/list?tab=1` matches `/list`).

## Production Baseline

The starter builds localized, integrity-checked JavaScript bundles. Component styles belong to the widget. Keep Angular, RxJS and Lit out of published artifacts. The build checks the original starter against the size baseline in `scripts/template-size-baseline.json`.

For local preview, serve the Bon3 v3 runtime entry and its `chunks/` directory at `public/widget-runtime/`, or set `WIDGET_DEV_RUNTIME_TARGET` to the running Portal Shell origin. The preview serves the module through the local Vite server. `VITE_WIDGET_RUNTIME_URL` can also name a trusted v3 ESM with CORS enabled.

## Commands

```bash
pnpm install
pnpm run dev
pnpm run ts-check
pnpm test
pnpm run extract-i18n
pnpm run check:rules
pnpm run lint
pnpm run build
pnpm run e2e
pnpm run lighthouse
```

`pnpm run lint` uses type-aware rules and fails on any warning. `pnpm run e2e` runs
Playwright against the dev preview in Chromium, Firefox and WebKit at 375x667
and 412x915 (`pnpm exec playwright install` once per machine). `pnpm run lighthouse`
runs Lighthouse CI on the preview with Chrome; accessibility and best
practices must score at least 95. Performance is measured on the Bon3 portal
build, because the production artifact only runs inside the host.

`pnpm run build` runs `check:rules` first. Before the first release, copy `.env.release.example` to `.env.release`, fill
its values locally, and run `chmod 600 .env.release`. Never commit that file.

`pnpm run build` creates:

```text
dist-lib/widget/       # publishable Angular library
dist/fa/index.js       # Persian remote artifact
dist/en/index.js       # English remote artifact
dist/widget.manifest.json
dist/widget-release.json
```

## Registry and lockfile

Dependencies use the public npm registry by default. For a different registry, provide a user-level npm configuration. The lockfile check rejects registry-specific tarball URLs for registry packages. Compare the package version and `dist.integrity` with `pnpm view <package>@<version> dist --json`, retain the verified integrity hash and let pnpm resolve the tarball using the configured registry. Recheck with `pnpm install --frozen-lockfile`.

## Localization

Define source messages with stable Angular Localize IDs:

```ts
readonly title = $localize`:@@widget.payment.title:پرداخت`;
```

Then run:

```bash
pnpm run extract-i18n
```

Keep Persian source messages in `src/locale/messages.xlf` and add English
targets to `src/locale/messages.en.xlf`. The production build fails when an
English translation is missing.

The release pipeline must publish both entries from `widget.manifest.json` and
resolve the active locale to the matching build URL. The portal passes
`widgetContext.locale` and `widgetContext.dir` to the custom element.

## Shared production runtime

Angular, RxJS and Angular forms come from the shared `bon3-angular@3.0.0` ES module. The widget declares the Bon3 element tags it uses in `src/main.ts`. The runtime imports their Lit definitions before registering the widget and sets `Bon3Widgets.ready[widgetId]` immediately. Keep Lit and the design-system implementation out of the locale bundles. Use typed standalone Angular directives to bind to the elements.

The runtime exposes `bon3-alert`, `bon3-app-header`, `bon3-bottom-navigation`, `bon3-bottom-navigation-item`, `bon3-button`, `bon3-card`, `bon3-field`, `bon3-icon` and `bon3-menu-item`. The starter renders primary and secondary buttons and a dismissible error alert. Components inherit the portal's palette and light/dark theme.

A release built for v2 must be ported to these elements, rebuilt for v3 and published under a new release version before it can run on the v3 host.

## Host Boundary

The widget receives snapshots through `widgetContext` and `widgetConfig` DOM
properties. It communicates outward through composed `widget-event` custom
events. It must not import portal internals or an Angular injector from the
host.

## Receipts

Native PNG/text receipt export uses the Bon3 receipt bridge inside the mobile application. The shared widget runtime does not expose a receipt element. Review and rebuild external receipt widgets as part of the v3 migration.

## Active Portal Theme

Inject `WidgetThemeService` to customize widget behavior by the active named
theme without importing Portal internals:

```ts
private readonly theme = inject(WidgetThemeService);

readonly compactHeader = computed(() => this.theme.is('night'));
readonly cardColor = computed(() =>
   this.theme.token('--color-surface', '#ffffff')
);

async selectSportTheme(): Promise<void> {
   await this.theme.set('sport');
}
```

`name()` and `tokens()` update when the user changes the Portal theme.
`set(name)` asks the Bon3 host to change the active theme for the whole
Portal. The host accepts only a theme configured for that Portal, applies its
complete token set, persists the selection, and sends the updated context to
every mounted widget.

For local development, define the names and tokens in `PREVIEW_THEMES` inside
`src/preview-theme-host.ts`. The preview host executes the same
`portal.theme.set` action without requiring Portal Shell.

### Light, dark and system mode

```ts
readonly darkArtwork = computed(() => this.theme.resolvedMode() === 'dark');

async useDarkMode(): Promise<void> {
   await this.theme.setMode('dark'); // portal.theme-mode.set
}
```

## Styles

Styles are SCSS. Component styles live in a sibling file referenced with
`styleUrl: './name.component.scss'`; the Vite dev build and `ng build widget`
both compile them. `src/styles.scss` is the single global stylesheet and is
embedded into the bundle.

The bundle injects that stylesheet into the portal `<head>` as
`<style id="bon3-widget-style-<globalName>">`. Portal Shell keeps it disabled
while no instance of the widget is mounted and, as a safety net, rewrites
page-wide selectors (`*`, `html`, `body`, `:root`) to the widget element. The
widget must not depend on that:

- Every rule in `src/styles.scss` starts with `#{$b3w-widget-tag}`: the widget's
  own custom element, whose tag Vite injects from `elementTag` in
  `widget.manifest.json`. (`b3w-widget-root` is only the Angular component
  selector and never appears in the DOM.) Never style `html`, `body`, `:root` or a bare `*`.
- Put all other styling in component styles.
- Keep the style id prefix; the host uses it to manage the stylesheet.

## Layout on phones

The portal draws a fixed bottom navigation over the content on phones and
exposes the height it needs as the inherited CSS variable
`--shell-bottom-clearance` (about 86px plus the device safe area; `0px` on
desktop and standalone pages). A widget that fills the screen sizes itself to
the space the shell leaves:

```scss
.page {
   min-height: calc(100dvh - var(--shell-bottom-clearance, 0px));
}
```

The template provides this as `--b3w-available-height` and the class
`.b3w-fill-screen`. A raw `100dvh`/`100vh`, or a formula such as `95dvh - 6rem`,
makes the portal scroll by the difference. Do not add bottom padding for the
navigation. `pnpm run dev` draws a stand-in navigation bar of the same height and
defines the variable (`src/preview-shell.ts`, development only), so the
constraint is visible while developing. Check 375x667 and 412x915.

Not every portal page has the bottom navigation. To preview a page without it,
set the boolean attribute `isFullBleed` on the widget element in `index.html`:

```html
<b3w-angular-routing-widget isFullBleed="true"></b3w-angular-routing-widget>
```

`"false"` or no attribute keeps the bar. With `"true"` the preview draws no bar and sets `--shell-bottom-clearance` to `0px`. The
attribute only affects `pnpm run dev`; the portal decides this in production, so
the widget must look right both ways.

## Bon3 rules checker

`scripts/check-bon3-rules.mjs` (`pnpm run check:rules`, part of `pnpm run build`)
fails the build on violations of the host contract and reports warnings:

- page-wide or unscoped global CSS, raw `100dvh`/`100vh` heights;
- `window.location`, `location.href/assign/replace`, `history.*`;
- absolute `http(s)://` URLs, `eval`, `new Function`, `document.write`;
- storing tokens, OTPs, challenges or passwords in browser storage;
- imports the shared runtime does not provide (only `@angular/common`,
  `@angular/common/http`, `@angular/core`, `@angular/core/rxjs-interop`,
  `@angular/elements`, `@angular/forms/signals`, `@angular/localize/init`,
  `@angular/platform-browser`, `@angular/router`, `rxjs`, `rxjs/operators`),
  `@shoelace-style/shoelace` or `lit` dependencies;
- NgModules and `zone.js`; warnings for decorator inputs/outputs, legacy
  `*ngIf`/`*ngFor` and `position: fixed`;
- `.agents/skills` and `.claude/skills` no longer being identical.

## Agent files

A widget repository is self-contained and never sees the Bon3 source. The
kit therefore ships everything a developer or an AI agent needs:

- `README.md`: quick start and the short list of Bon3 requirements;
- `AGENTS.md`: the complete contract (what runs where, layout and CSS,
  navigation, network and security, host API, lifecycle, localization, release,
  Angular 22 conventions, known browser issues, definition of done);
- `.agents/skills/` and `.claude/skills/` (identical copies):
  `bon3-widget-developer` for the Bon3 contract and `angular-developer`
  for Angular;
- `docs/`: this guide.

Update these files together with any change to the host contract.
