# Angular Routing Widget Template

Angular 22 workspace for a routable Bon3 remote widget.

## Projects

- `widget`: publishable Angular library under `projects/widget`.
- `widget-artifact`: Angular application bootstrap that registers the library
  component as a custom element.
- Vite packages the bootstrap as the single IIFE artifact expected by the
  portal runtime.

The widget is standalone, zoneless, and signal-first. Its Angular router is
isolated from the host router. Internal routes are exposed as clean child paths
such as `/metabank/fa/payments/detail`; no hash, widget name, or widget ID is
added to the browser URL.

The host reports its route in `widgetConfig.initialRoute`. The widget navigates
on mount and whenever that route changes. Context updates (theme, permissions)
and replaced config objects with the same route keep the current page, so they
do not cancel its pending requests. The host mirrors only the decoded path of
`widget-route-change`, so the comparison ignores the query and fragment unless
the host route sets them (`/list?tab=1` matches `/list`).

## Production Baseline

- Angular 22 with strict templates, zoneless change detection, and AOT linking.
- `@angular/compiler` is build-time only and is never imported by the runtime.
- `@teyf/design-system` owns its global CSS, font, icons, component
  registration, and internal Shoelace dependencies.
- Consumer widgets import no Shoelace package, theme, component, utility, font,
  or Teyf stylesheet directly.
- `provideTayf()` preserves the canonical CSS tokens supplied by Bon3 at
  runtime. Theme and palette changes therefore propagate without rebuilding the
  widget.
- `provideHttpClient()` includes the template's `widgetApiErrorInterceptor`.
  It supports the Bon3 localized envelope, legacy `errorDetail.message`,
  and Go/Fiber `error` response shapes. It also converts unsuccessful HTTP 200
  business payloads (`success: false` or non-zero `responseCode`) into an
  `HttpErrorResponse` for feature-level recovery and local UI presentation.
  The displayed message and exposed code retain upstream
  `errorDetail.message/exceptionCode` or `error/code`; a local fallback is used
  only when neither contract provides a usable value. Upstream request IDs are
  read from the response body or `x-request-id`/`x-correlation-id` header.
  Handled HTTP errors do not emit `widget-event:error` or create a host toast.
- Use `SKIP_WIDGET_API_ERROR` in an `HttpContext` only when a request must
  intentionally consume the raw business-error envelope.
- Reserve `widget-event:error` for fatal widget load, mount, registration, or
  runtime failures that the widget cannot present or recover from locally.
- The legacy Jalali `Date` override is not imported; Teyf's date picker
  converts dates itself.
- Vite embeds widget CSS and public assets into the final IIFE artifact.
- Production builds externalize Angular and RxJS to the versioned
  `metabase-angular` shared runtime. Development continues to resolve them from
  the widget's local `node_modules`.
- Teyf is consumed per component through standalone Angular adapters:

   ```ts
   import { TeyfButton } from '@teyf/angular/button';

   @Component({
      imports: [TeyfButton],
      template: `<teyf-button variant="primary" />`
   })
   export class HomeComponent {}
   ```

   Each adapter imports only its own Teyf component for registration. Production
   externalizes the adapter too using Teyf’s `@teyf/angular/build` helper. The
   host consumes `@teyf/angular/runtime`, which owns lazy loading, caching and
   sharing the classes. Widget-kit only supplies host namespace paths. Teyf wraps
   the complete factory so Angular definitions receive actual adapter classes
   after their imports resolve. No adapter implementation, Lit or Shoelace is in
   the widget artifact; template type checking still uses the installed adapters.
   `MetaBaseWidgets.ready[widgetId]` includes imports and Angular bootstrap, so
   the host can report failures or timeout before mounting.
   This single-file IIFE loads its own adapters before the factory; it does not
   promise separate route-level component downloads. The shared page theme is
   initial; component styles and assets follow their component chunks.

- Teyf utility classes are scoped to the widget element in `src/styles.scss`
  (`@include meta.load-css('@teyf/design-system/scss/utilities')`). Production
  builds keep only the utilities whose names appear literally in widget
  sources (Teyf's PostCSS plugin `@teyf/design-system/postcss` in
  `vite.config.ts`); do not assemble utility class names at runtime.

The original starter must remain smaller than the independently rebuilt Teyf
1.2.3 template (`ac2f467`): 14,992 bytes for Persian and 14,371 for English.
`pnpm run check:template-size` checks final localized files and runs during build.
It does not apply this starter-specific budget to initialized product widgets.
Translation is followed by final minification; private source maps chain through
both transforms to the original widget sources.

In production the Bon3 host page provides Teyf's page theme
(`@teyf/design-system/styles/theme.css`), whose Teyf tokens follow the
portal's theme tokens, and the Persian font. `theme.css` only names the font
(`--app-font-family`); `styles/font.css` declares it. The bootstrap loads both
only for the standalone dev preview:

```ts
import './styles.scss';

if (import.meta.env.DEV) {
   void import('@teyf/design-system/styles/theme.css');
   void import('@teyf/design-system/styles/font.css');
}
```

Adapters type-check Teyf tags, so `CUSTOM_ELEMENTS_SCHEMA` is not used. Event
payloads from web components must be narrowed from `Event` to a typed
`CustomEvent` in component code.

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

Install registry packages through the Nexus `npm-group` URL in `.npmrc`.
`npm-hosted` is the publishing repository. A local resolution can record its
tarball URL in `pnpm-lock.yaml`, while CI reads `npm-group` metadata with a
different URL. pnpm then stops with `ERR_PNPM_TARBALL_URL_MISMATCH` even when
both URLs serve the same bytes. The kit dependency gate rejects these hosted
URLs without installing packages; CI also runs it before each install.

When upgrading Teyf, compare each changed lockfile entry with the group's
published metadata, for example:

```bash
pnpm view @teyf/angular@1.5.9 dist --json --registry=https://repo.fam724.ir/repository/npm-group/
pnpm view @teyf/design-system@1.5.9 dist --json --registry=https://repo.fam724.ir/repository/npm-group/
```

If `dist.integrity` matches the lockfile and `dist.tarball` uses the canonical
`npm-group` path, remove only the stale `tarball` field from the affected
entries. Keep their versions and integrity hashes: pnpm derives the download
URL from `.npmrc` and verifies the bytes. Validate with
`pnpm install --frozen-lockfile`, then commit the lockfile. An integrity
disagreement requires investigating the package before changing its hash.

Existing widgets merge the kit fix and retain their own extra dependencies
when resolving lockfile conflicts. Check that the repaired Teyf entries are
included; CI does not rewrite a widget's lockfile or disable pnpm verification.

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

## Teyf Theme and Palette

The Bon3 host owns canonical variables such as `--color-primary-*`,
`--color-surface`, `--surface-secondary`, `--text-primary`, and
`--color-border`. Widget styles should consume semantic tokens instead of
hard-coded light colors. Do not call Shoelace APIs or override `--sl-*`
variables from the widget.

For standalone development, token overrides may be applied to
`document.documentElement`. In the hosted portal, call `provideTayf()` without
local theme overrides so the portal remains the source of truth.

## Shared Production Runtime

`widget.manifest.json` declares the exact runtime used by the production build:

```json
{
   "runtime": {
      "id": "metabase-angular",
      "version": "1.0.0"
   }
}
```

Install `@teyf/design-system` and `@teyf/angular` at the same exact released
version. Teyf owns its loaders and build integration. The host bundler generates
shared dependency chunks in `dist/widget-runtime`; do not copy generated chunk
files into this repository or maintain their names by hand. The widget validator
rejects copied runtime/chunk directories in `dist`.

The Portal loads and verifies this runtime before evaluating the widget. Do not
remove the runtime declaration or add Angular, RxJS, Teyf, Lit, or Shoelace back
to the production artifact. A runtime version change requires rebuilding and
releasing the widget. Local `pnpm run dev` remains fully standalone.

## Host Boundary

The widget receives snapshots through `widgetContext` and `widgetConfig` DOM
properties. It communicates outward through composed `widget-event` custom
events. It must not import portal internals or an Angular injector from the
host.

## Receipts

Show a transaction receipt with `<teyf-receipt>` from `@teyf/angular/receipt`.
Teyf draws the receipt image itself and handles saving (the iOS share sheet's
"Save Image", a download elsewhere), text sharing and image sharing; the widget
only supplies the data. Set `bankLogo: true` on card, sheba or account items to
show the issuing bank. Do not build receipt images, downloads or share flows in
the widget, and do not call Bon3 for them.

```ts
import { TeyfReceipt } from '@teyf/angular/receipt';
```

```html
<teyf-receipt
   full-page
   [status]="'success'"
   [titleText]="title"
   [items]="items"
   [downloadBtnText]="saveText"
   [shareBtnText]="shareText"
   fileName="transfer-receipt"
></teyf-receipt>
```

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

The palette above (`name()`, `tokens()`) is separate from the light/dark mode.
`mode()` is the user's choice, `'light' | 'dark' | 'system'` (default
`'system'`, which follows the device on web and in the native apps), and
`resolvedMode()` is what the portal currently paints. Use Teyf and theme tokens
for colours so both modes work without widget code; read `resolvedMode()` only
for things tokens cannot express (for example choosing an illustration).

```ts
readonly darkArtwork = computed(() => this.theme.resolvedMode() === 'dark');

async useDarkMode(): Promise<void> {
   await this.theme.setMode('dark'); // portal.theme-mode.set
}
```

The portal keeps the mode on the device only. Older hosts do not send a mode
(`mode()` stays `'system'`) and reject `setMode`. Icons loaded with
`teyf-icon [src]` keep the colours written in the SVG, so use
`fill="currentColor"` for icons that must follow the text colour. The preview
host implements `portal.theme-mode.set` too.

## Styles

Styles are SCSS. Component styles live in a sibling file referenced with
`styleUrl: './name.component.scss'`; the Vite dev build and `ng build widget`
both compile them. `src/styles.scss` is the single global stylesheet and is
embedded into the bundle.

The bundle injects that stylesheet into the portal `<head>` as
`<style id="metabase-widget-style-<globalName>">`. Portal Shell keeps it disabled
while no instance of the widget is mounted and, as a safety net, rewrites
page-wide selectors (`*`, `html`, `body`, `:root`) to the widget element. The
widget must not depend on that:

- Every rule in `src/styles.scss` starts with `#{$mbw-widget-tag}`: the widget's
  own custom element, whose tag Vite injects from `elementTag` in
  `widget.manifest.json`. (`mbw-widget-root` is only the Angular component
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

The template provides this as `--mbw-available-height` and the class
`.mbw-fill-screen`. A raw `100dvh`/`100vh`, or a formula such as `95dvh - 6rem`,
makes the portal scroll by the difference. Do not add bottom padding for the
navigation. `pnpm run dev` draws a stand-in navigation bar of the same height and
defines the variable (`src/preview-shell.ts`, development only), so the
constraint is visible while developing. Check 375x667 and 412x915.

Not every portal page has the bottom navigation. To preview a page without it,
set the boolean attribute `isFullBleed` on the widget element in `index.html`:

```html
<mbw-angular-routing-widget isFullBleed="true"></mbw-angular-routing-widget>
```

`"false"` or no attribute keeps the bar. With `"true"` the preview draws no bar and sets `--shell-bottom-clearance` to `0px`. The
attribute only affects `pnpm run dev`; the portal decides this in production, so
the widget must look right both ways.

## Bon3 rules checker

`scripts/check-metabase-rules.mjs` (`pnpm run check:rules`, part of `pnpm run build`)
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
- Teyf imports other than `@teyf/angular/<component>` adapters (the dev
  bootstrap may also load `@teyf/design-system/styles/theme.css` and
  `styles/font.css`); a warning
  for `CUSTOM_ELEMENTS_SCHEMA`;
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
  `metabase-widget-developer` for the Bon3 contract and `angular-developer`
  for Angular;
- `docs/`: this guide.

Update these files together with any change to the host contract.
