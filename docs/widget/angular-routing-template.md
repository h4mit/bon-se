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
- The Jalali Date compatibility asset is loaded before widget bootstrap.
- Vite embeds widget CSS and public assets into the final IIFE artifact.
- Production builds externalize Angular, RxJS, and Teyf to the versioned
  `metabase-angular` shared runtime. Development continues to resolve them from
  the widget's local `node_modules`.

The shared bootstrap is intentionally small:

```ts
import '@teyf/design-system/assets/jalali-date.js';
import { provideTayf } from '@teyf/design-system';
import './styles.css';

provideTayf();
```

`CUSTOM_ELEMENTS_SCHEMA` is scoped to Angular components whose templates use
Teyf web components. Event payloads from web components must be narrowed from
`Event` to a typed `CustomEvent` in component code.

## Commands

```bash
pnpm install
pnpm run dev
pnpm run ts-check
pnpm test
pnpm run extract-i18n
pnpm run check:rules
pnpm run build
```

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
Teyf draws the receipt image itself and handles saving, text sharing and image
sharing; the widget only supplies the data. In a native app, the receipt uses the
host's `TeyfReceipt` Capacitor plugin to save to Photos/gallery or open the system
share sheet. Browser/PWA saving uses the iOS share sheet or a download elsewhere.
The native path requires a Teyf release containing the native receipt bridge;
the previously installed `1.5.6` does not call this plugin. Set `bankLogo: true` on card, sheba or account items to
show the issuing bank. Do not build receipt images, downloads or share flows in
the widget, and do not call Bon3 for them.

```ts
import { TeyfReceipt } from '@teyf/angular/receipt';
```

```html
<teyf-receipt full-page [status]="'success'" [titleText]="title" [items]="items" [downloadBtnText]="saveText" [shareBtnText]="shareText" fileName="transfer-receipt"></teyf-receipt>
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
  `@angular/platform-browser`, `@angular/router`, `@teyf/design-system`, `rxjs`,
  `rxjs/operators`), `@shoelace-style/shoelace` or `lit` dependencies;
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

## Native widget storage contract

Approved widgets use `device.storage.get|set|remove|clear` for shared state on
Android/iOS. The Host binds the verified user and mounted release; widget
payloads contain only an allowlisted key and an opaque string up to 64 KiB.
Owners may mutate, approved consumers are read-only, and native failure never
falls back to browser storage. See the canonical
[secure-storage contract](../architecture/widget-secure-storage.md).

## Optional communications capability (host API v1)

When the portal enables `communications` and has an authenticated viewer, the host shares one SSE connection across widgets. Do not create EventSource/fetch streams in widgets. No manifest change or new runtime dependency is required; existing artifact and dependency validators remain applicable. This is additive to host API v1: on older hosts the optional actions have no handler and `execute` returns an empty results array.

The example below belongs to an approved `widget-chat-*` release. An approved
`widget-notifications-*` release uses only the notification actions and receives
only notification events. Other widgets cannot subscribe to this channel.

```ts
const stop = widgetHostApi.subscribe('portal.communication.event.v1', event => {
   // Deduplicate event.id and reconcile event.cursor with HTTP history.
   // Render event.data.text as text, never unsanitized HTML.
});
const [history] = await widgetHostApi.execute({
   action: 'portal.chat.messages.v1',
   payload: { conversationId: 'assistant-01', after: 0 }
});
const [sent] = await widgetHostApi.execute({
   action: 'portal.chat.send.v1',
   payload: {
      conversationId: 'assistant-01',
      text: 'Hello',
      idempotencyKey: crypto.randomUUID()
   }
});
// Preserve that same idempotencyKey if retrying this logical send.
// Call stop() on unmount; the host also removes subscriptions on slot cleanup.
```

Notification actions are `portal.notifications.list.v1` (`{ after: 0 }`) and
`portal.notifications.read.v1` (`{ id: notificationId }`). History returns
`{ items, cursor, hasMore }`; follow `cursor` while `hasMore` is true. Events
have version 1, a stable `id`, an owner-scoped numeric `cursor`, `type`,
`occurredAt` and `data`. Types are `notification.created`, `notification.read`
and `chat.message.created`. Messages include `data.conversationId`, `data.text`
and a server-assigned `data.sender` (`user` or `agent`). A conversation belongs
to the current user's mailbox; the counterpart can be a bot or any trusted
internal agent. No provider credential or internal owner ID belongs in a widget.
These are message events, not token deltas or multi-user-room permissions.

### Authorized communication widget sources

Communications capabilities are granted only to these host-owned, versioned release ID families:

| Mounted release ID                                            | Allowed actions                                                | Events received on `portal.communication.event.v1` |
| ------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------- |
| `widget-chat-<major>.<minor>.<patch>[-<prerelease>]`          | `portal.chat.messages.v1`, `portal.chat.send.v1`               | `chat.message.created`                             |
| `widget-notifications-<major>.<minor>.<patch>[-<prerelease>]` | `portal.notifications.list.v1`, `portal.notifications.read.v1` | `notification.created`, `notification.read`        |

The release ID comes from the host's mounted, published widget assignment. Widget payloads or a widget-supplied context cannot choose it. Both the host bridge and the Shell's intent handlers validate the source; missing, malformed, unrelated and cross-capability sources fail closed with `communication_source_forbidden` before any HTTP operation. Only approved sources can subscribe to the event channel, and each receives only its own event types. Subscriptions to communication command payloads and unknown reserved communication actions are denied. Widgets cannot publish the host-owned event through `execute`.

The host binds identity to one mount rather than reading a mutable slot ID on each call. Unmount, replacement and failure clean up subscriptions and revoke retained host references (`widget_host_unmounted`). Generic `widgetHost.request` is for registered service proxies: it rejects the reserved `portal` service namespace and dot-segment traversal (`widget_service_request_invalid`), so mailbox calls use the authorized intent contract.

These are host capability checks for reviewed, same-origin widget releases. Backend session, portal ownership, CSRF and internal publishing authorization remain authoritative. This does not introduce a browser isolation sandbox for arbitrary widget JavaScript. Adding another communication widget family requires a reviewed policy/contract update; enabling the portal feature flag alone grants no widget access.
