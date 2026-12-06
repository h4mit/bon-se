# Angular Routing Widget Template

Angular 22 workspace for a routable Bon3 remote widget.

### Authentication widget sessions

Assigning an active authentication release grants only its mounted host API three versioned actions. Each accepts no payload and resolves to a single result in the usual host result array.

| Action                            | Result                                                               |
| --------------------------------- | -------------------------------------------------------------------- |
| `portal.auth.session.current.v1`  | Read the display reference for this tab's verified portal session.   |
| `portal.auth.session.rotate.v1`   | Generate a new display reference for the same authenticated session. |
| `portal.auth.session.sign-out.v1` | End that portal's BFF session and clear its display reference.       |

```ts
const [session] = await widgetHost.execute<WidgetAuthSessionResponse>({
   action: WIDGET_AUTH_SESSION_ACTIONS.current
});
```

`session.token` is a random display string or `null`. The host reads the assigned portal from the mount and checks its session with the BFF. Content slots and retained handles from a previous mount cannot execute these actions. The reference stays in memory and has no authority at an API boundary. Use cookie-authenticated relative BFF requests for login and OTP. Individual widget releases run as trusted JavaScript in the host page.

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

## Bon3 rules checker

`scripts/check-bon3-rules.mjs` (`pnpm run check:rules`, part of `pnpm run build`)
fails the build on violations of the host contract and reports warnings:

- page-wide or unscoped global CSS, raw `100dvh`/`100vh` heights;
- `window.location`, `location.href/assign/replace`, `history.*`;
- absolute `http(s)://` URLs, `eval`, `new Function`, `document.write`;
- storing tokens, OTPs, challenges or passwords in browser storage;
- Use the shared runtime for Angular, RxJS and Bon3 elements.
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
