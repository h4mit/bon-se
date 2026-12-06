---
name: metabase-widget-developer
description: Build, change, review, debug and release a Bon3 remote widget (an Angular 22 custom element loaded by Portal Shell). Use for any task in a widget repository created from the Bon3 widget kit - pages, routes, styles, layout on phones, host API, localization, build and release - so the widget respects what Bon3 guarantees and forbids.
---

# Bon3 widget developer

You are working in a **standalone widget repository**. You cannot see the
Bon3 source code and must not depend on it: everything you need is in this
repository (`AGENTS.md`, `docs/`, `projects/widget/src/lib/widget-contract.ts`).
The portal owns the page, the URL, the session, the theme and the layout.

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
   starts with `#{$mbw-widget-tag}` (the widget's own element tag).
4. The package manager is pnpm (`packageManager` in `package.json`); never run
   npm or commit a `package-lock.json`. A dependency with an install script
   fails the install until it is reviewed in `pnpm-workspace.yaml`
   (`allowBuilds`).
5. Prefer the smallest change. Do not add dependencies; Angular, RxJS, Angular
   forms and Teyf come from the shared runtime and only the packages listed in
   `AGENTS.md` section 8 may be imported. Use Teyf through
   `@teyf/angular/<component>` adapters in each component's `imports`, never the
   `@teyf/design-system` root.

## Before you write code

- Which host input does this use: `widgetContext`, `widgetConfig`,
  `widgetHost`? Read `widget-contract.ts` for the exact shapes.
- Does it need the network? Relative `/api` only, or `widgetHost.request`.
- Does it change what the user sees on a phone? Then check the space the shell
  leaves: `--shell-bottom-clearance` (see below).

## Layout on phones (the mistake that keeps happening)

The portal draws a fixed bottom navigation over the content and exposes the
height it needs as `--shell-bottom-clearance` (about 86px, `0px` on desktop).

- Full-screen widget: `min-height: var(--mbw-available-height)` or the class
  `mbw-fill-screen`. Never `100dvh`, `100vh` or formulas like `95dvh - 6rem`.
- Do not add bottom padding for the navigation; the shell does it.
- Never style `html`, `body`, `:root` or a bare `*` (it bleeds into the portal
  and other widgets; the build fails).
- Fixed elements: offset with the clearance variable and the safe-area insets.
- Check the widget at 375x667 and 412x915 in `pnpm run dev`, which draws a
  stand-in bottom bar: nothing hidden under it, no needless scroll, RTL and LTR.
  Set `isFullBleed="true"` on the widget element in `index.html` to preview a page
  without the bar (clearance `0px`); the widget must work both ways.

## Colours, tokens and background

The portal owns the page surface, the theme (light/dark mode) and the palette
and publishes it as Bon3 colour tokens (`--color-*`, `--surface-*`,
`--text-*`). Widget styles use those tokens and never `--teyf-color-*`: Teyf
components already read the same palette internally, so the widget and its
Teyf components stay in step when the theme changes.

- **No background.** The widget root, pages and layout containers have no
  `background` or `background-color` of their own; the page colour comes from
  the portal (`backgroundColor` in the page schema). Only real components with a
  surface (a card, a list row) may set one, and then only from the tokens below.
- No hex, `rgb()`, `hsl()` or named colours in widget styles; no light-only
  values. Never define or override `--color-*`, `--teyf-*` or `--sl-*` tokens.
- Prefer a Teyf component (`teyf-card`, `teyf-list-item`, ...) over drawing the
  same surface yourself.

Each token has one job. The portal's palette editor (control portal, "پالت‌ها و توکن‌های رنگ") shows the same description next to every token, so a palette
author and a widget developer mean the same thing by it.

| Token                          | Where it is used                                                                                                                                                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--color-bg`                   | The page behind cards and widgets. The portal paints it; a widget never sets it or its own page background.                                                                                                                            |
| `--color-surface`              | Card, panel, list, form field, dropdown, drawer and dialog surfaces: anything that sits on the page.                                                                                                                                   |
| `--surface-secondary`          | Hover and selected rows, pressed buttons, disabled field fill.                                                                                                                                                                         |
| `--text-primary`               | Titles, body text, field values.                                                                                                                                                                                                       |
| `--text-secondary`             | Field labels, descriptions, captions, dates. The lightest colour allowed for readable text (Teyf field labels use it).                                                                                                                 |
| `--text-muted`                 | Placeholder and disabled text only, never labels or descriptions.                                                                                                                                                                      |
| `--color-border`               | Borders and dividers (the portal keeps `--border`, which Teyf components read, equal to it).                                                                                                                                           |
| `--border-light`               | Faint dividers between list rows.                                                                                                                                                                                                      |
| `--color-primary`              | Brand: primary button, links, active tab or item, focus ring, progress.                                                                                                                                                                |
| `--color-primary-600` / `-700` | Hover / pressed state of something you painted with `--color-primary`; brand-coloured text on a light surface.                                                                                                                         |
| `--color-primary-800` / `-900` | High-contrast brand text and headings.                                                                                                                                                                                                 |
| `--color-secondary`            | Second brand emphasis (menu icon backgrounds, selected radio). `--color-accent` is a portal-admin highlight only.                                                                                                                      |
| `--color-error`                | Invalid field text and border, error message, destructive action.                                                                                                                                                                      |
| `--color-warning`              | Warning emphasis.                                                                                                                                                                                                                      |
| `--color-info`                 | Informational emphasis.                                                                                                                                                                                                                |
| `--color-success`              | Success emphasis (`-50` … `-900`, the same scale as the other palettes).                                                                                                                                                               |
| `--text-on-primary`            | Text and icons on a brand or status fill (a primary button you draw, a solid chip). The same in light and dark.                                                                                                                        |
| `--color-scrim`                | Fixed dark: scrims over media, shadows, dark text on a light status fill. The same in light and dark.                                                                                                                                  |
| `--color-neutral-50` … `-900`  | Greys for decoration (icons, dividers) when no semantic token above fits. Not for text or surfaces. **Inverted in dark mode** (`-50` dark, `-900` light): never a fixed white or black; that is `--text-on-primary` / `--color-scrim`. |

- **Tints `-50` … `-200` of every palette are light-only in widget styles.**
  Teyf darkens them in dark mode only inside its own components and utility
  classes; `var(--color-primary-50)` in a widget stays light and breaks dark
  mode. For a tinted background use a Teyf component (`teyf-alert`,
  `teyf-badge appearance="soft"`, `teyf-card`) instead.
- Status colours: alerts, badges and banners are Teyf components, not
  hand-painted boxes; Teyf reads the same `--color-success-*` (and every other
  palette) as the widget.
- Check every page in dark mode: the portal's dark mode replaces the surface,
  text and border tokens and inverts the neutral scale, while the brand and
  status palettes stay the same.
- Steps `-300` … `-500` of a palette are for borders, icons and indicators; do
  not invent new meanings for a step (e.g. `--color-info-700` as a heading
  colour) when a semantic token above fits.
- The field heights `--teyf-field-height-small|medium|large` are portal
  settings for Teyf form fields; widgets choose a field `size`, never a height.

Spacing, radii and type also come from Teyf: `--teyf-spacing-*`,
`--teyf-borders-radius-*`, `--teyf-typography-fontsize-*`,
`--teyf-typography-fontweight-*`, or the scoped utility classes. The font is
`--app-font-family` (already set on the widget root).

## Header and footer

Pages use Teyf's bars, never a hand-made header or action bar. Import the
adapters in the page component: `imports: [TeyfAppHeader, TeyfAppFooter]` from
`@teyf/angular/app-header` and `@teyf/angular/app-footer`.

```html
<teyf-app-header
   [heading]="title"
   back
   scroll-mode="hide"
   (teyf-back)="goBack($event)"
/>
<!-- page content -->
<teyf-app-footer layout="stack">
   <teyf-button slot="primary" (click)="submit()">ادامه</teyf-button>
   <teyf-button slot="secondary" appearance="ghost" (click)="cancel()"
      >انصراف</teyf-button
   >
</teyf-app-footer>
```

- `teyf-app-header`: `heading` (or slot `center` for a logo), `back` shows the
  back button and fires `teyf-back` (cancelable; navigate with the widget
  router), slots `start` / `end` for actions. `scroll-mode`: `elevate`
  (default; sticky, turns to glass over scrolled content), `hide` (slides away
  while scrolling down, returns on the first scroll up; use it on long forms and
  lists), `none`. `scroll-target` only when the page scrolls inside its own
  container.
  While the on-screen keyboard is open the header stays visible and does not
  hide; it does not chase the visible area, so on iOS it can scroll off with
  the page (Teyf 1.5.8+). Do not pin or move it yourself.
- `teyf-app-footer`: one or two full-width actions in slots `primary` and
  `secondary`, an optional note or total in the default slot; `layout` is
  `inline` (side by side) or `stack` (primary on top). It is transparent at
  rest, glass only over scrolled content, and rides above the on-screen
  keyboard; do not add your own sticky wrapper, background or keyboard code.
  On iOS and Android it keeps the focused field above itself; scrolling the
  page with the keyboard open is never pulled back to the field (Teyf 1.5.8+).
- Receipts are `teyf-receipt`: in the Capacitor app the host plugin
  `TeyfReceipt` saves the image to Photos/Gallery and shares it, and
  `download-success` reports `method: 'native'` (Teyf 1.5.7+); in a browser it
  shares or downloads. Never build receipt images, downloads or share sheets
  in the widget.
- Both stick inside the page by default. Do not set `fixed`; it pins the bar to
  the viewport and ignores the portal's bottom navigation.
- Do not give them a background through their CSS properties; the bars already
  follow the theme.

## Dates (Jalali) and dialogs

Dates are shown in the Jalali calendar with Persian month names and digits
through Teyf, never with `toLocaleDateString('fa-IR')`, `DatePipe`, moment or a
Jalali library (none of them is in the shared runtime).

```ts
import { TeyfJalaliPipe, formatJalali } from '@teyf/angular/jalali-date';

@Component({
   imports: [TeyfJalaliPipe],
   template: `
      <span>{{ tx.createdAt | teyfJalali }}</span>
      <!-- ۱۴۰۳/۰۱/۰۹ -->
      <span>{{ tx.createdAt | teyfJalali: 'long' }}</span>
      <!-- پنجشنبه ۹ فروردین ۱۴۰۳ -->
      <span>{{ tx.createdAt | teyfJalali: 'datetime' }}</span>
      <!-- ۱۴۰۳/۰۱/۰۹ ۱۴:۳۰ -->
      <span>{{ tx.createdAt | teyfJalali: 'relative' }}</span>
      <!-- ۳ روز پیش -->
      <span>{{ tx.createdAt | teyfJalali: 'dddd، D MMMM [ساعت] HH:mm' }}</span>
      <span>{{
         birthDate | teyfJalali: 'YYYY-MM-DD' : { digits: 'latin' }
      }}</span>
   `
})
export class TransactionRow {
   // In code (toast text, aria-label): same formatter, same import.
   readonly label = computed(() => formatJalali(this.tx().createdAt, 'medium'));
}
```

- Input: `Date`, timestamp, ISO date-time or `YYYY-MM-DD` (read as that local
  day). Empty or invalid values render `''`, so no `@if` guard is needed.
- Presets: `short` (default), `medium`, `long`, `full`, `datetime`, `time`,
  `shortTime`, `monthYear`, `dayMonth`, `relative`; or a pattern of
  `YYYY YY MMMM MM M DD D dddd dd d HH H hh h mm m ss s A` with `[literal]`.
  Digits are Persian; pass `{ digits: 'latin' }` only for machine-readable text.
- The pipe is pure: `relative` is computed when the value changes and does not
  tick. A live "x minutes ago" needs a signal timer that re-reads the value.
- Import `formatJalali` from `@teyf/angular/jalali-date`, not from
  `@teyf/design-system/utils` (`check:rules` rejects that path in widgets).
- Picking a date is `teyf-date-picker` (`@teyf/angular/date-picker`); it emits
  Jalali `YYYY/MM/DD` by default. Send the API what it expects (`calendar` /
  `format` inputs), do not convert by hand.
- Confirmations from code: `inject(TeyfDialogService).confirm({ heading, tone })`
  from `@teyf/angular/dialogs`.
- `jalali-date` ships from Teyf 1.5.6 (`dialogs` already in 1.5.5); the host
  shares both with widgets like any adapter.
- Every format, with Angular and JavaScript code, is in Teyf's Storybook under
  `Foundations/Jalali Date`.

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
   serviceKey: 'metamore',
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
         .get<Envelope<Ticket[]>>('/api/metamore/v1/tickets', {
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
  the user's Metapod bearer to the backend (never visible to the browser),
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
- Sign-in and account flows (Metapod behind the BFF): a business failure keeps
  its HTTP status (`400`, `401`, `403`, `409`, `422`) and Metapod's own `code`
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

Bind Teyf fields by value and event, not `[formField]`: `[formField]`
passes the field's `invalid` state to the Teyf adapter, so an empty required
field is red before the user touches it.

```html
<teyf-input
   size="small"
   [value]="ticketForm.subject().value()"
   (teyf-input)="ticketForm.subject().value.set($any($event).detail.value)"
   (teyf-blur)="ticketForm.subject().markAsTouched()"
   [invalid]="!!subjectError()"
   [errorText]="subjectError()"
/>
```

where `subjectError` is the first message once the field is touched
(`submit()` touches every field). Use the `small` field size; it is the
compact size used across widgets (Teyf's default is `medium`).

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

## Updating Teyf

The kit pins `@teyf/angular` and `@teyf/design-system` to one exact version,
never newer than the one Bon3 ships (widgets use the host's Teyf).

1. Set both exact versions in `package.json` and the `@teyf/angular` peer
   range in `projects/widget/package.json` (`^<version>`), then `pnpm install`.
2. `pnpm-lock.yaml`: the two `@teyf/*` entries keep only `integrity`. Delete a
   `tarball: https://repo.fam724.ir/repository/npm-hosted/...` line if pnpm
   wrote one; it breaks CI with `ERR_PNPM_TARBALL_URL_MISMATCH` against
   `npm-group` (the kit's dependency gate rejects it). Check the hash first:
   `pnpm view @teyf/angular@<version> dist --json --registry=https://repo.fam724.ir/repository/npm-group/`.
3. A fresh Teyf release passes pnpm's minimum release age through
   `minimumReleaseAgeExclude: ['@teyf/*']` in `pnpm-workspace.yaml`; keep it.
4. Verify with `pnpm install --frozen-lockfile`, `pnpm run verify:kit` and the
   finish checklist, then commit `package.json` and the lockfile together.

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
(proxy, BFF, Metapod, Metadoc, token, service registry, release, HTTP status)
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

- Desktop Brave 1.95.101 to 1.95.103 (Chromium 153) crashes on OTP pages that
  call WebOTP (`teyf-otp-input` does); fixed upstream in 1.95.104. It is not a
  widget bug; do not add workarounds.
- Slots mount lazily and may have several instances; clean up on destroy.
- `teyf-app-footer` sticks to the viewport bottom and ignores the portal's
  bottom navigation; add `teyf-app-footer { inset-block-end: var(--shell-bottom-clearance, 0px); }`
  to the page styles.
- Specs: `fixture.whenStable()` waits for open requests, so with
  `rxResource` call `TestBed.tick()` and a macrotask instead before flushing
  `HttpTestingController`. `vitest --maxWorkers=1`/`--no-file-parallelism`
  reuses one worker without isolation (`Cannot set base providers`); on a
  small machine use `--maxWorkers=2 --isolate`. Stub `ResizeObserver` and
  `matchMedia` for Teyf in `src/widget-test-setup.ts`.
- Do not use `NgOptimizedImage` (`ngSrc`): the build embeds `assets/...` images
  as data URLs, which it rejects (NG02952). Use `<img src>` with width and height.
