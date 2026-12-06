---
name: bon3-widget-developer
description: Build, change, review, debug and release a Bon3 remote widget (an Angular 22 custom element loaded by Portal Shell). Use for any task in a widget repository created from the Bon3 widget kit - pages, routes, styles, layout on phones, host API, localization, build and release - so the widget respects what Bon3 guarantees and forbids.
---

# Bon3 widget developer

You are working in a **standalone widget repository**. You cannot see the
Bon3 source code and must not depend on it: everything you need is in this
repository (`AGENTS.md`, `docs/`, `projects/widget/src/lib/widget-contract.ts`).
The portal owns the page, the URL, the session, the theme and the layout.

Authentication releases use the mounted host actions in `WIDGET_AUTH_SESSION_ACTIONS` after OTP verification. The display reference belongs to one tab and portal. Login, verification and logout use cookie-authenticated Bon3 endpoints. Build and submit the two localized bundles and their release metadata together.

## Always

1. Read `AGENTS.md` first. It is the contract; this skill is the routine.
2. Use the `angular-developer` skill (same folder) for every Angular decision.
   This is an Angular 22 app: standalone components only, zoneless, signal-first
   (`signal`, `computed`, `input()`, `output()`, `inject()`), built-in control
   flow (`@if`, `@for`), no NgModules, no `zone.js`, lazy routes. `OnPush` is
   Angular 22's default; still write it explicitly (lint requires it) and never
   use `ChangeDetectionStrategy.Eager`. HttpClient uses the `fetch` backend; add
   `withXhr()` only if a feature needs upload progress.
3. Styles are SCSS. Component styles live in a sibling `.scss` file
   (`styleUrl`); `src/styles.scss` is the only global sheet and every rule in it
   starts with `#{$b3w-widget-tag}` (the widget's own element tag).
4. The package manager is pnpm (`packageManager` in `package.json`); never run
   npm or commit a `package-lock.json`. A dependency with an install script
   fails the install until it is reviewed in `pnpm-workspace.yaml`
   (`allowBuilds`).
- Use the shared runtime for Angular, RxJS and Bon3 elements.
## Before you write code

- Which host input does this use: `widgetContext`, `widgetConfig`,
  `widgetHost`? Read `widget-contract.ts` for the exact shapes.
- Does it need the network? Relative `/api` only, or `widgetHost.request`.
- Does it change what the user sees on a phone? Then check the space the shell
  leaves: `--shell-bottom-clearance` (see below).

## Layout on phones (the mistake that keeps happening)

The portal draws a fixed bottom navigation over the content and exposes the
height it needs as `--shell-bottom-clearance` (about 86px, `0px` on desktop).

- Full-screen widget: `min-height: var(--b3w-available-height)` or the class
  `b3w-fill-screen`. Never `100dvh`, `100vh` or formulas like `95dvh - 6rem`.
- Do not add bottom padding for the navigation; the shell does it.
- Never style `html`, `body`, `:root` or a bare `*` (it bleeds into the portal
  and other widgets; the build fails).
- Fixed elements: offset with the clearance variable and the safe-area insets.
- Check the widget at 375x667 and 412x915 in `pnpm run dev`, which draws a
  stand-in bottom bar: nothing hidden under it, no needless scroll, RTL and LTR.
  Set `isFullBleed="true"` on the widget element in `index.html` to preview a page
  without the bar (clearance `0px`); the widget must work both ways.

## Bon3 design system

Angular, RxJS and Angular forms come from the shared `bon3-angular@3.0.0` ES module. The widget declares the Bon3 element tags it uses in `src/main.ts`. The runtime imports their Lit definitions before registering the widget and sets `Bon3Widgets.ready[widgetId]` immediately. Keep Lit and the design-system implementation out of the locale bundles. Use typed standalone Angular directives to bind to the elements.

The runtime exposes `bon3-alert`, `bon3-app-header`, `bon3-bottom-navigation`, `bon3-bottom-navigation-item`, `bon3-button`, `bon3-card`, `bon3-field`, `bon3-icon` and `bon3-menu-item`. The starter renders primary and secondary buttons and a dismissible error alert. Components inherit the portal's palette and light/dark theme.

A release built for v2 must be ported to these elements, rebuilt for v3 and published under a new release version before it can run on the v3 host.

Keep the widget root transparent. Apply theme tokens to component surfaces, use logical properties in both languages and reserve the shell bottom navigation clearance. Each widget owns the styles for its internal layout. Format dates using an explicit `Intl.DateTimeFormat` calendar and locale.

## Navigation and host

- Never touch `window.location` or `history`. Use the widget router; leave the
  widget with `widget-event` `{ type: 'navigate', route }`.
- Inter-widget and portal actions go through `widgetHost.execute` (intents) and
  `widgetHost.subscribe`; other services through `widgetHost.request` (see
  "Backend data and forms" below for today's `HttpClient` path and the target).
- Fatal failures only: `widget-event` `{ type: 'error' }`. Handled HTTP errors
  are shown by the widget (`WidgetErrorFeedbackService`).
- The host writes `widgetConfig` and `widgetContext` again on every portal
  navigation and theme change. Only a changed `initialRoute` may move the
  widget router (the template's `WidgetComponent` does this; keep it). Never
  navigate from an effect on `widgetContext` or on the whole `widgetConfig`
  object: it rebuilds the page and cancels its requests, which users see as a
  jump between pages. The host mirrors only the decoded path of
  `widget-route-change`, so compare routes by path, not by `router.url`.

### Page action-bar badges

The portal page header (configured per page in Control) can show a count or a
dot on its shortcut buttons, e.g. unread notifications on the bell. A widget
sets it with a host intent; the admin gives the shortcut the same key.

```ts
widgetHost.execute({
   action: 'portal.action-bar.badge',
   payload: { key: 'notifications.unread', value: 3 }
});
```

- `key`: lowercase letters, digits, `.`, `_`, `-` (max 64). Agree on it with
  whoever configures the page; a key no shortcut uses is simply ignored.
- `value`: a whole number ≥ 0 (0 hides the badge, above 99 shows `99+`) or
  `true`/`false` for a dot. Anything else is rejected (`execute` resolves
  `[false]`), so never send strings or negative numbers.
- Send it whenever the value changes (after loading, after the user reads
  items, from a realtime event). The host keeps the last value per key for the
  signed-in viewer and drops it on sign-out; it does not poll the widget.
- A badge may instead read a service field directly (configured in Control);
  then the widget sends nothing. Do not do both for one shortcut.
- The header itself belongs to the host: never draw a badge on the portal
  header from widget CSS or DOM.

## Backend data and forms

### REST through Bon3

Every backend call goes through Bon3; never an absolute URL or a direct
call to a team backend. There are two ways in, and the second is the target:

1. **Today:** `HttpClient` with a relative URL
   `/api/<serviceKey>/<version>/<path>`, as the existing widgets do.
2. **Target:** `widgetHost.request`. The request then runs on the host's
   HttpClient, so Bon3 owns the interceptors (progress, request queue,
   errors, session) for every widget. Move to it as Bon3 takes over those
   interceptors; keep all calls of a backend in one service class so the
   switch is a change in that class only.

```ts
const page = await widgetHost.request<Envelope<Ticket[]>>({
   serviceKey: 'services',
   version: 'v1',
   path: 'tickets',
   method: 'GET',
   query: { page: 1, limit: 20 }
});
```

`widgetHost.request` rejects the reserved `portal` service key and `.`/`..`
path segments (`widget_service_request_invalid`); mutations that must not
repeat pass `idempotencyKey`. The standalone preview has no host service
proxy, so its `request` rejects; use path 1 there.

Today's path, in one service class:

```ts
@Injectable({ providedIn: 'root' })
export class TicketsApi {
   private readonly http = inject(HttpClient);
   list(page: number): Observable<TicketPage> {
      return this.http
         .get<Envelope<Ticket[]>>('/api/services/v1/tickets', {
            params: { page, limit: 20 }
         })
         .pipe(
            map(response => ({ items: response.data, meta: response.meta }))
         );
   }
}
```

- With `HttpClient` the widget uses **its own** Angular application and
  HttpClient: only the template interceptors run (`widgetApiErrorInterceptor`
  and the dev-only bearer interceptor), not the portal's (progress bar,
  request queue), so show your own skeletons and loading states. With
  `widgetHost.request` the portal's interceptors apply.
- Control's proxy does the rest server-side: session cookie, token refresh,
  the user's Keycloak bearer to the backend (never visible to the browser),
  service-to-widget assignment, method/KYC/permission checks, timeout, size
  limit and error normalization. The proxy is CSRF-exempt.
- The service must be assigned to the widget in the Bon3 service registry
  with every HTTP method the widget uses (`GET`, `POST`, `PATCH`, ...).
- A success body reaches the widget unchanged. A failure arrives as
  `{ success: false, statusCode, code, message: { fa, en }, details, meta: { requestId } }`.
  `code` is the backend's code (`TICKET_STATE_CONFLICT`, ...);
  `details.upstream.validation` is `[{ path, code, message: { fa, en } }]`
  for field errors; keep `meta.requestId` for support. A dev proxy straight to
  the backend shows the raw body instead (`error.code`, `error.message`,
  `error.details`), so read both shapes. Backends that answer
  `{ success: false, error: { code, message: { fa, en }, details } }` keep
  their `code` and field issues through the proxy; show the backend's
  `message` in the viewer's language instead of a generic text.
- Sign-in and account flows (Keycloak behind the BFF): a business failure keeps
  its HTTP status (`400`, `401`, `403`, `409`, `422`) and Keycloak's own `code`
  (e.g. `7135`) and `message`. Show that message as it is; do not add your own
  length, pattern or business checks with your own error codes on top of it.
- Errors the page renders itself (form fields, inline alerts) set
  `context: new HttpContext().set(WIDGET_SKIP_ERROR_TOAST, true)`; others get
  the template toast.
- `429`: read `Retry-After` and disable the action until it passes. Never
  retry a `POST` automatically. Send `idempotencyKey` where the API has one.

### Reads: `rxResource`

Use `rxResource` (`@angular/core/rxjs-interop`) for every read; no manual
`subscribe` with `loading`/`error` signals.

```ts
readonly filter = signal<'all' | 'open'>('all');
private readonly page = linkedSignal({ source: this.filter, computation: () => 1 });
readonly pages = rxResource({
   params: () => ({ filter: this.filter(), page: this.page() }),
   stream: ({ params }) => this.api.list(params)
});
// Accumulate "load more" pages; a new first page replaces them.
readonly items = linkedSignal<Page | undefined, Item[]>({
   source: () => (this.pages.hasValue() ? this.pages.value() : undefined),
   computation: (page, previous) =>
      page === undefined
         ? (previous?.value ?? [])
         : page.meta.page === 1
           ? page.items
           : [...(previous?.value ?? []), ...page.items]
});
```

- Route parameters: `toSignal(inject(ActivatedRoute).paramMap.pipe(map(...)))`
  as the resource `params`; return `undefined` to skip loading.
- After a mutation, replace the shown value with the response
  (`resource.set(updated)`) or `resource.reload()`; a 404 is
  `resource.error()` with `HttpErrorResponse.status === 404`.

### Forms: Signal Forms

Model, validators and submission come from `@angular/forms/signals`
(`form`, `required`, `maxLength`, `validate`, `submit`). Server field errors
return from the `submit` action with their `fieldTree`:

```ts
readonly ticketForm = form(this.draft, path => {
   required(path.category, { message: $localize`:@@x.categoryRequired:...` });
   validate(path.subject, ({ value }) =>
      value().trim() ? undefined : { kind: 'required', message: '...' });
   maxLength(path.subject, 150);
});

save(): void {
   void submit(this.ticketForm, async field => {
      try {
         await firstValueFrom(this.api.create(field().value()));
         return undefined;
      } catch (error) {
         // map details.upstream.validation to fields, else a form-level error
         return [{ kind: 'server', message, fieldTree: field.subject }];
      }
   });
}
```

## Realtime (host communications stream)

Add realtime **only when the backend contract defines push delivery**. A
REST-only API (for example a notification inbox served by list/count
endpoints) is loaded on open and again when the tab becomes visible
(`visibilitychange`); never poll on a timer.

When the portal enables the `communications` feature and the viewer is signed
in, the host keeps **one** SSE connection for all widgets and republishes its
events as the host action `portal.communication.event.v1`. Widgets never open
`EventSource` or streaming `fetch` themselves and need no dependency.

Access is bound to the mounted release ID (`widgetId`); nothing else grants it:

| Release ID                      | `execute` actions                                              | Events received                             |
| ------------------------------- | -------------------------------------------------------------- | ------------------------------------------- |
| `widget-chat-<semver>`          | `portal.chat.messages.v1`, `portal.chat.send.v1`               | `chat.message.created`                      |
| `widget-notifications-<semver>` | `portal.notifications.list.v1`, `portal.notifications.read.v1` | `notification.created`, `notification.read` |

Any other release gets `communication_source_forbidden` (thrown by
`subscribe`/`execute`). A new widget family needs a reviewed Bon3 policy
change first; the feature flag alone grants nothing.

```ts
@Injectable()
export class InboxEvents {
   private readonly root = inject(WidgetComponent, { optional: true });
   private readonly changed = signal(0);
   readonly version = this.changed.asReadonly(); // use as rxResource params

   constructor() {
      effect(onCleanup => {
         const host = this.root?.widgetHost();
         if (host) onCleanup(this.listen(host));
      });
   }

   private listen(host: WidgetHostApi): () => void {
      try {
         return host.subscribe('portal.communication.event.v1', payload => {
            if (isEvent(payload)) this.changed.update(value => value + 1);
         });
      } catch {
         return () => undefined; // older host or stream not granted
      }
   }
}
```

- Event: `{ version: 1, id, cursor, type, occurredAt, data: { text, title?, sender?, notificationId?, conversationId? } }`.
  Validate the payload (`version === 1`, known `type`) before using it;
  deduplicate by `id`; render `data.text` as text, never HTML.
- History: `execute({ action: 'portal.chat.messages.v1', payload: { conversationId, after } })`
  and `portal.notifications.list.v1` (`{ after }`) return
  `{ items, cursor, hasMore }`; follow `cursor` while `hasMore`.
- Send: `portal.chat.send.v1` with `{ conversationId, text, idempotencyKey: crypto.randomUUID() }`;
  reuse the same key when retrying that message.
- Clean up: keep the unsubscribe from `subscribe` and call it on destroy
  (`effect` cleanup does it); the host also drops subscriptions on unmount and
  revokes the host reference, so a call after unmount throws
  `widget_host_unmounted`. Never keep `widgetHost` in a module-level variable.
- On older hosts these actions have no handler: `execute` returns `[]`.
- Events are only produced when a backend publishes to the user's Bon3
  mailbox. Do not build a widget on the stream until that producer exists.

## Updating the design system

Build the Bon3 shared runtime, update the kit manifest to the supported version, and verify widget readiness with the real runtime. Existing published versions remain immutable.

For local preview, serve the Bon3 v3 runtime entry and its `chunks/` directory at `public/widget-runtime/`, or set `WIDGET_DEV_RUNTIME_TARGET` to the running Portal Shell origin. The preview serves the module through the local Vite server. `VITE_WIDGET_RUNTIME_URL` can also name a trusted v3 ESM with CORS enabled.

## Types, lint and accessibility

- TypeScript 6 with `strict` and `noUncheckedIndexedAccess`: indexed reads can be
  `undefined`; narrow them instead of asserting. Keep runtime guards for browser
  features (`'share' in navigator`) and host input (`unknown` payloads).
- ESLint is type-aware and fails on any warning. Fix the code; do not add
  `eslint-disable` comments (unused ones are errors) or loosen rules.
- Text colours must meet WCAG AA: `--text-muted` is the disabled-text colour,
  so readable labels use `--text-secondary` or `--text-primary`.

## Security

- No tokens, OTPs, challenges or passwords in storage, URLs, logs or DOM.
- No absolute URLs, `eval`, `new Function`, dynamic `innerHTML`.
- Access can be denied (KYC); do not assume the widget is visible or callable.

## Localization

Persian is the source (`$localize` with `:@@widget.area.name:متن`), English
targets go in `src/locale/messages.en.xlf`; run `pnpm run extract-i18n`. The
build fails on a missing English translation.

Error and empty-state texts are plain and user-facing, in both languages: say
what happened and what the user can do next. Never name internal pieces
(proxy, BFF, Keycloak, S3, token, service registry, release, HTTP status)
or show raw `code` values; keep `meta.requestId` only as a support reference.

## Finish checklist (run all, report real results)

```bash
pnpm run ts-check && pnpm run lint && pnpm test && pnpm run prettier:check
pnpm run check:rules      # Bon3 contract checks
pnpm run build            # includes check:rules, localize, validate, size, pack
pnpm run e2e              # Playwright: Chromium, Firefox, WebKit; 375x667, 412x915
pnpm run lighthouse       # accessibility and best practices >= 95
```

- No errors and no warnings in any of them; every `check:rules` warning is
  fixed. Run the suite twice before calling a change done.
- `pnpm exec playwright install` once per machine; WebKit on Linux also needs
  the system libraries from `pnpm exec playwright install-deps webkit`.
- Versions: `node scripts/publish-widget.mjs bump patch|minor|major` keeps
  `package.json`, `widget.manifest.json` and `widgetId` aligned. Never publish
  over an existing version; the SRI hash is tied to the exact file.
- Authentication widgets: exactly three artifacts, 100 KiB target per language
  bundle, all assets embedded, no token ever visible to the browser.
- Update `AGENTS.md`, `README.md` and `docs/` when behavior or rules change.

## Known issues to remember

- Slots mount lazily and may have several instances; clean up on destroy.
- Do not use `NgOptimizedImage` (`ngSrc`): the build embeds `assets/...` images
  as data URLs, which it rejects (NG02952). Use `<img src>` with width and height.
