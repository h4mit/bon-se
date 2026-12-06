# Bon3 Widget Kit

مستندات storage امن ویجت‌ها:

- [گزارش پیاده‌سازی](widget-secure-storage-implementation-report.md)
- [راهنمای استفاده](widget-secure-storage-usage.md)

This kit is the starting point for widgets that live in a separate repository
and are later uploaded to Bon3 Control.

## Artifact Contract

The maintained Angular routing template creates intermediate build output for
both supported locales:

- `dist/fa/index.js` and `dist/en/index.js` - localized browser bundles;
- `dist/widget.manifest.json` - the source manifest copied for validation;
- `dist/widget-release.json` - generated metadata and integrity hashes.

The publish step turns those intermediate files into exactly three platform
artifacts:

- `<widget-id>.fa.js`;
- `<widget-id>.en.js`;
- `<widget-id>.release.json`.

`widget.manifest.json` is source/build input and is not a fourth production
release artifact.

The first phase intentionally keeps the manifest small:

```json
{
   "schemaVersion": 1,
   "widgetId": "mobile-topup-1.0.0",
   "version": "1.0.0",
   "elementTag": "b3w-mobile-topup",
   "globalName": "Bon3MobileTopupWidget",
   "displayName": "Mobile Topup",
   "kind": "content",
   "entry": "index.js"
}
```

## Migrating a deployed portal to runtime v3

1. Inventory the exact release assigned to every authentication widget and page slot. Older release metadata can omit its runtime. Inspect the original manifest or build revision for those releases.
2. For each Angular v2 release, replace its design-system integrations, declare the supported Bon3 tags, set `runtime` to `{"id":"bon3-angular","version":"3.0.0"}` and publish a new immutable version with both locale bundles, their SRI values and the generated release JSON.
3. Test staged host and widget releases together in Persian, English, light and dark modes. Include native login, navigation, receipt actions and form controls where the widget supplies them. Check the approved project/role assignments before switching.
4. Deploy the matching shell and widgets together. Keep the previous shell image, bundle URLs and assignment snapshot for rollback. An already-built v2 bundle needs its original host runtime. Rewriting its metadata or overwriting its URL cannot upgrade it.

The Control Portal and BFF reject new JSON uploads declaring an incompatible `bon3-angular` version. Existing metadata and widgets built independently of that runtime remain eligible for their own deployment checks.

## Host Runtime

`portal-shell` injects these properties into the custom element:

- `widgetContext`: locale, text direction, portal name, channel, theme, the
  viewer's Keycloak widget `permissions` (`resource -> scopes`, empty when signed
  out) and host metadata
- `widgetConfig`: per-widget configuration from the page/widget release schema

The shell also exposes translations on:

```ts
window.Bon3Widgets.i18n;
window.Bon3Widgets.locale;
```

Widget code must not import application internals. It should communicate with
the shell through DOM properties and `widget-event` custom events.

Authentication widgets may use `WIDGET_BIOMETRIC_ACTIONS` from the template
contract. `status` controls whether the native button is shown; `enable` is
called only after username/password and OTP succeed; `login` returns
`otp_required` without exposing the recovered password; and `forget` removes
the device credential after password change/reset or an explicit forget-device
logout. The native host owns Keychain/Keystore access. Widgets must not call a
Capacitor plugin or use browser storage for credentials. These intents are
authorized only for the currently mounted authentication widget and become
unavailable when it unmounts; content/profile widgets cannot invoke them.

## Portal Theme

Angular widgets use `WidgetThemeService` from the generated template. The
current `name` and complete token set come from `widgetContext`:

```ts
private readonly theme = inject(WidgetThemeService);

readonly isSport = computed(() => this.theme.is('sport'));
readonly cardColor = computed(() =>
   this.theme.token('--color-surface', '#fff')
);
```

To change the active theme, call the host action instead of changing DOM
attributes or browser storage:

```ts
await this.theme.set('sport');
```

In Widget Kit development this action is simulated by the preview host. In a
released widget, Portal Shell validates the theme against the active portal,
stores it for the authenticated user and portal, and reapplies the complete
token set. The saved selection becomes that user's default on the next visit.
Public portals without an authenticated user keep the selection locally.

What each token is for is written once and shown in two places: next to the
token in the control portal palette editor
(`portal-manager/utils/portal-token-descriptions.ts`) and in the token table of
the widget kit's `bon3-widget-developer` skill. Change both together.

Routing widgets treat successful, cancelled, failed, and skipped navigation as
terminal events. Every terminal event releases host-navigation state, while
only a successful `NavigationEnd` emits `widget-route-change`.

## Local Commands

Create a new standalone widget repository from this workspace:

```bash
pnpm run widget-kit:create
```

The command asks for widget name, display name, description, version, output
path, template type, widget kind, package scope and optional Git repository SSH
URL. Use `authentication` for a portal-owned login flow and `content` for page
widgets. The default template type is `angular`, so widget teams write Angular code. The
published boundary is still a custom element because `portal-shell` loads remote
widgets by `elementTag`.

Use `web-component` only for very small non-Angular widgets.

If a Git SSH URL is provided, the scaffolded widget is initialized as a Git
repository with `origin` set to that URL. The wizard can also commit and push
the initial scaffold when requested.

For automation, the same values can still be passed with flags such as
`--name`, `--display-name`, `--description`, `--version`, `--out`, `--kind`,
`--git-ssh` and `--push`.

Example for a portal-specific authentication widget:

```bash
pnpm run widget-kit:create \
  --name bon3-auth \
  --display-name "Bon3 Authentication" \
  --description "Bon3 intro, login, OTP, registration and password reset" \
  --version 0.1.0 \
  --out ../bon3-auth-widget \
  --template angular-routing \
  --kind authentication \
  --scope bon3
```

`widgetId` is generated automatically as `widget-name-version` and is not
requested from the widget team. Publishing a new release updates both the
manifest `version` and the version suffix in `widgetId`.

From a widget repository:

```bash
pnpm install
pnpm run dev
pnpm run test
pnpm run build
```

From this workspace:

```bash
pnpm run widget-kit:template:test
pnpm run widget-kit:template:build
pnpm run widget-kit:example:test
pnpm run widget-kit:example:build
```

The Angular template builds an Angular-authored widget into the same artifact
contract. Teams edit the Angular files under `projects/widget/src/lib`, style
them with SCSS, run the repository publish command, and upload the generated
Persian bundle, English bundle, and release metadata.

### Files every generated widget repository contains

Widget repositories live outside this workspace and never see the Bon3
source, so the template carries the contract itself. `create-widget` copies them
from `tools/widget-kit/angular-routing-template` (they are colocated there
because the scaffolder copies the folder) together with `docs/README.md` from
`docs/widget/`:

- `README.md`, `AGENTS.md`: quick start, Bon3 requirements, the complete
  rules (layout on phones with `--shell-bottom-clearance`, page-wide CSS ban,
  relative `/api`, no browser navigation or token storage, shared-runtime imports,
  Angular 22 conventions, release and known browser issues);
- `.agents/skills/` and `.claude/skills/`: identical copies of the
  `bon3-widget-developer` and `angular-developer` skills;
- `scripts/check-bon3-rules.mjs`: `pnpm run check:rules`, run by
  `pnpm run build`, fails on violations of those rules;
- `src/preview-shell.ts`: development-only stand-in for the portal bottom
  navigation so widgets are built against the real constraint.

When the host contract changes (for example a new inherited CSS variable), update
the template `AGENTS.md`, its skill copies, the checker and
`docs/widget/angular-routing-template.md` together.

The Angular routing template also registers `widgetApiErrorInterceptor`. It
normalizes supported backend business failures into `HttpErrorResponse` and
leaves the error observable failed so the widget can render its own local error
state or retry. Handled HTTP errors never emit `widget-event:error`; that host
event is reserved for fatal widget load, mount, registration, or runtime
failures. Requests that intentionally consume a raw business-error envelope can
opt out of normalization with `SKIP_WIDGET_API_ERROR`.

## Starting A Widget By Forking widget-kit

Teams can publish a standalone widget-kit repository by mirroring
`tools/widget-kit/angular-routing-template`. Teams without access to this
workspace fork that repository instead of running `pnpm run widget-kit:create`
here. A fork still carries the template's placeholder name, display name,
element tag and manifest, so the first thing to run in the fork is:

```bash
pnpm run init
```

This asks for the same values the in-workspace wizard asks for (name, display
name, description, version, kind, package scope) and rewrites `package.json`,
`widget.manifest.json`, the Persian placeholder strings, `index.html`,
`README.md` and `docs/README.md` in place — everything `create-widget.mjs`
would otherwise do from outside the fork. Only `pnpm run widget-kit:create`
(used from inside bon3-workspace) and `pnpm run init` (used inside a fork)
exist — keep both current together when the host contract changes.

## Existing Widgets: Adopting widget-kit As An Upstream

Widget repositories created by hand before `widget-kit` was published (or
generated before a template fix such as a CI or certificate change) can pull
future template updates without losing their own code:

```bash
git remote add upstream "$WIDGET_KIT_GIT_URL"
git fetch upstream
git merge upstream/main --allow-unrelated-histories -X ours
```

`-X ours` keeps the widget's own file content on conflict (its `package.json`
name/version, `widget.manifest.json` identity, and any widget-specific code),
so this only pulls in files the widget never touched or template-only changes
(`.gitlab-ci.yml`, `scripts/check-bon3-rules.mjs`,
`.agents/skills/`, `.claude/skills/`). Do not run `pnpm run init` again after
this merge — the widget's identity is already set. Review the merge diff
before pushing; a file the widget customized on purpose (for example
`AGENTS.md` with widget-specific notes) may still need a manual pick between
`--ours` and the incoming version.

## Independent login widgets

Create a repository for each team or product. Pick a unique widget name and choose `authentication` in either the workspace wizard or the standalone kit's `pnpm run init`.

```sh
pnpm run widget-kit:create --name widget-retail-login --kind authentication --out ../widget-retail-login
cd ../widget-retail-login
pnpm install
pnpm run dev
```

Set `VITE_PREVIEW_PORTAL_NAME` in the widget's ignored `.env.local` to the name of a portal configured in your development BFF. The Vite `/api` proxy must point to that BFF. Serve the shared runtime from `public/widget-runtime/` or set `WIDGET_DEV_RUNTIME_TARGET` to your local Portal Shell origin. The generated starter includes login, a five-digit OTP, registration and password recovery. Each team owns its screens, identifiers, release versions and translations.

After OTP verification, call the mounted host with `WIDGET_AUTH_SESSION_ACTIONS.current`. The host checks the BFF session and returns `[{ token }]`; `token` is null for a visitor. A verified session gets a random display reference scoped to this tab and portal. `rotate` replaces that reference. `signOut` asks the BFF to revoke the matching portal session. All three actions take no payload. Treat the reference as opaque and keep it out of API calls and storage. The BFF holds the Keycloak credentials. On the portal dashboard, open **Session display reference** to see the current value.

## Upload Flow

1. Run `pnpm run build` in the widget repository.
2. Open the Control Portal widget release registry. Select the matching files from `release/` together: `<widgetId>.fa.js`, `<widgetId>.en.js` and `<widgetId>.release.json`.
3. Register the release and make it active. Open Portal Management, select the portal, choose that release in **Authentication**, then save. This grants the mounted login widget access to the host's three session actions for this portal.
4. For a content widget, choose its release in the page layout builder. To roll back a portal login, select the previous ready, active authentication release and save. Open the portal in a new page to load the selected bundle.

An authentication widget receives its current host route as
`widgetConfig.initialRoute` and must support the portal auth routes it owns
(for example `intro`, `login`, `otp`, `register`, and `forgot-password`). It
must call the Bon3 backend through relative `/api` endpoints (or a
host-provided API for non-auth services). Direct calls to Keycloak and browser
storage of access/refresh/challenge tokens are forbidden.

Production authentication releases are fail-closed and consist of exactly the
three platform artifacts: an English bundle, a Persian bundle, and release
metadata. Every artifact must have an object key and valid SRI. Each localized
authentication bundle has a 100 KiB production target. The widget build reports
larger bundles as a warning and `bon3-control` currently accepts each
artifact up to 20 MiB. PNG illustrations and other presentation assets are
embedded by the widget build; they must not create additional release files or
depend on MinIO paths at runtime.

## Widget-rendered error feedback

The routing template's `widgetApiErrorInterceptor` reads the documented
`ApiErrorResponse` contract (see the "قرارداد خطا در Swagger" section of
`docs/auth/authentication-authorization.md`): Bon3, and anything proxied
through Control, always answers a failed request with a real non-2xx HTTP
status and a `{ success: false, message: { fa, en } }` body, so Angular's
`HttpClient` already surfaces it as an `HttpErrorResponse`.

Local dev that points `proxy.conf.json` straight at a team backend (bypassing
Control's proxy) sees that backend's raw, un-normalized response instead —
the same two shapes Control's own `safeUpstreamError` recognizes and would
otherwise normalize: `{ responseCode, errorDetail: { message } }` and
`{ success: false, error }`, including as a business failure carried by
HTTP 200. The interceptor recognizes both directly, mirroring
`apps/bon3-control/src/app/shared/errors/safe-upstream-error.ts`, so it
does not guess at other body shapes; a genuinely undocumented error body is
left for the caller to handle with no toast shown. `status === 0` (network
failure) gets a localized fallback message.

`WidgetComponent` — the same root rendered in Vite preview and hosted
production — reads `WidgetErrorFeedbackService` and shows one Bon3
`bon3-alert` in the widget for the resolved message; a later error
replaces it, and closing or a 6s timeout clears it. This is not dev-only:
dev and production differ only in which backend responses the widget sees
(direct team backends in local dev vs. Control-proxied always in
production), not in whether the widget shows its own feedback.

Use `WIDGET_SKIP_ERROR_TOAST` on requests whose errors are rendered inline
instead. This only suppresses the widget's own toast; the error still
reaches the subscriber. The template does not add refresh tokens or login
redirects. Direct calls to other backends belong only to a separately
configured local development proxy (see `proxy.conf.json`); production
browser calls still go through Control. No proxy allowlist, CORS or
credential behavior is relaxed by this interceptor.

## Biometric host contracts

Authentication widgets use `portal.auth.biometric.*.v1` for native login and
are authorized by the source id of the currently mounted authentication
release. The profile content widget uses the distinct
`portal.content.biometric.{status|enable|forget}.v1` settings contract. Portal
Shell accepts that contract only from versioned `widget-profile-*` releases;
there is intentionally no content-widget login action. Both contracts are
native-only and report unavailable in Browser/PWA without web-storage fallback.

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
