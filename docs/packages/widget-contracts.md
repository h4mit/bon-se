# @metabase-workspace/meta/widget-contracts

Framework-agnostic TypeScript contracts shared between host applications, remote widgets, installed widgets, and tooling.

This library contains **only interfaces, types, and pure type guards** — no Angular, no runtime dependencies, no HTTP calls. It is the single source of truth for the shape of every message that crosses the boundary between a widget and its host.

## Installation

This library is published as a standalone package. Consumer applications install it directly:

```sh
pnpm add @metabase-workspace/meta/widget-contracts
```

Within the monorepo it is resolved via the TypeScript path alias `@metabase-workspace/meta/widget-contracts`.

## Modules

### `WidgetReleaseManifest` — `manifest.ts`

Describes the artifact metadata that every widget bundle must provide.
Both installed and remote widgets carry a manifest file (`widget.manifest.json`) alongside their bundle.

```ts
import { WidgetReleaseManifest } from '@metabase-workspace/meta/widget-contracts';

const manifest: WidgetReleaseManifest = {
   schemaVersion: 1,
   widgetId: 'widget.loan-overview',
   version: '1.2.0',
   elementTag: 'mbw-loan-overview',
   entry: 'index.js',
   globalName: 'MetaBankLoanOverviewWidget',
   displayName: 'Loan Overview'
};
```

Localized widgets can publish locale-specific entry scripts while keeping a
single release manifest:

```ts
const manifest: WidgetReleaseManifest = {
   schemaVersion: 1,
   widgetId: 'widget.mobile-topup',
   version: '1.0.0',
   elementTag: 'mbw-mobile-topup',
   entry: 'fa/index.js',
   locales: {
      fa: 'fa/index.js',
      en: 'en/index.js'
   }
};
```

| Field           | Required | Description                                        |
| --------------- | -------- | -------------------------------------------------- |
| `schemaVersion` | ✅       | Manifest schema version, currently `1`             |
| `widgetId`      | ✅       | Stable, unique widget identifier                   |
| `version`       | ✅       | Semantic version string                            |
| `elementTag`    | ✅       | Custom element tag the widget registers            |
| `entry`         | ✅       | Default entry script filename for remote widgets   |
| `locales`       | —        | Optional locale-specific entry script map          |
| `integrity`     | —        | Optional SRI hash, or a per-locale SRI hash map    |
| `globalName`    | —        | Optional `window` global exposed after script load |
| `displayName`   | —        | Human-readable label for the control portal        |

---

### `WidgetContext` / `WidgetConfig` — `context.ts`

Runtime data that the host application injects into every widget slot.

```ts
import { WidgetContext, WidgetConfig } from '@metabase-workspace/meta/widget-contracts';

// Context is shared across all widgets on the page
const context: WidgetContext = {
   locale: 'fa',
   dir: 'rtl',
   portalName: 'metabank',
   channel: 'web',
   // The viewer's Metapod widget grants from /me; {} when signed out.
   permissions: { 'metabank-widget-loan': ['VIEW'] },
   extra: { userId: 'u-001' }
};

// Config is per-widget — the shape is defined by each widget author
const config: WidgetConfig = {
   showBalance: true,
   accountId: 'acc-xyz'
};
```

The host passes these as **DOM properties** (not attributes) on the mounted custom element:

```ts
element['widgetContext'] = context;
element['widgetConfig'] = config;
```

---

### `InstalledWidgetRegistration` / `RemoteWidgetRegistration` — `registration.ts`

Shapes used when registering a widget with the `WidgetRegistryService`.

```ts
import { InstalledWidgetRegistration, RemoteWidgetRegistration, isRemoteWidget } from '@metabase-workspace/meta/widget-contracts';

// Compiled into the app bundle
const installed: InstalledWidgetRegistration = {
   widgetId: 'widget.account-summary',
   elementTag: 'mbw-account-summary'
};

// Loaded at runtime from a URL
const remote: RemoteWidgetRegistration = {
   widgetId: 'widget.loan-overview',
   elementTag: 'mbw-loan-overview',
   scriptUrl: 'https://cdn.example.com/widgets/loan-overview/1.2.0/index.js',
   integrity: 'sha256-abc123==' // optional SRI hash
};

// Type guard
if (isRemoteWidget(remote)) {
   console.log(remote.scriptUrl); // TypeScript narrows correctly
}
```

---

### `WidgetHostEvent` / `WidgetIntent` — `events.ts`

Events that flow **from a widget outward** to the surrounding portal shell.

#### Load state

```ts
import { WidgetLoadState } from '@metabase-workspace/meta/widget-contracts';
// 'idle' | 'loading' | 'loaded' | 'error'
```

#### Host events

A widget dispatches a DOM `CustomEvent("widget-event")` whose `detail` conforms to one of the following shapes:

```ts
import { WidgetHostEvent } from '@metabase-workspace/meta/widget-contracts';

// Widget successfully mounted
{ type: 'ready', widgetId: 'widget.account-summary' }

// Fatal script load, mount, element registration, or runtime failure.
// Handled HTTP/domain errors stay inside the widget UI.
{ type: 'error', widgetId: 'widget.loan-overview', message: '...', cause?: unknown }

// Widget requests a portal navigation
{ type: 'navigate', widgetId: 'widget.account-summary', route: 'services/transfer' }
```

A widget dispatches events like this:

```ts
this.dispatchEvent(
   new CustomEvent('widget-event', {
      bubbles: true,
      composed: true, // crosses Shadow DOM boundary
      detail: { type: 'navigate', widgetId: 'widget.account-summary', route: 'services/transfer' }
   })
);
```

#### Intents

Intents are higher-level actions that widgets send to the shell for processing:

```ts
import { WidgetIntent } from '@metabase-workspace/meta/widget-contracts';

const intent: WidgetIntent = {
   action: 'request-loan',
   payload: { amount: 50_000_000, currency: 'IRR' }
};
```

Native widget state uses the stable `WIDGET_STORAGE_ACTIONS` contract. The Host
binds the mounted release and verified user; neither identity is accepted from
the payload:

```ts
await widgetHost.execute({
   action: WIDGET_STORAGE_ACTIONS.set,
   payload: { key: WIDGET_STORAGE_KEYS.digitalSign, value: opaqueState }
});
const [stored] = await widgetHost.execute<WidgetStorageValueResponse>({
   action: WIDGET_STORAGE_ACTIONS.get,
   payload: { key: WIDGET_STORAGE_KEYS.digitalSign }
});
```

Native values are bounded to `WIDGET_STORAGE_MAX_VALUE_BYTES`; owners may
write/remove/clear their allowlisted keys and approved consumers are read-only.
See [`widget-secure-storage.md`](../architecture/widget-secure-storage.md).

#### Backend service requests

Widgets use Angular `HttpClient` with a relative Bon3 URL. They never call
the upstream host directly and never send a Metapod token. Each destination
backend is registered with a stable key such as `metapay` or `metaloan`:

```ts
private readonly http = inject(HttpClient);

createTransfer(payload: TransferRequest): Observable<TransferResult> {
   return this.http.post<TransferResult>(
      '/api/metapay/v1/transfers/create',
      payload
   );
}

loans(): Observable<Loan[]> {
   return this.http.get<Loan[]>('/api/metaloan/v2/loans', {
      params: { page: 1 }
   });
}
```

The browser sends `/api/...` to the Portal Shell origin. The development proxy
or production Nginx forwards that path to `metabase-control`. The BFF derives
the service from the URL, checks that the service is assigned to at least one
published widget in the resolved portal, resolves its registered base
target, preserves the complete `/api/<service>/<version>/<path>` path, validates
service method/path/KYC policy, and applies the widget's exact access level.
An `all` widget can proxy without a session or upstream token. `registered` and
`verified` widgets require the matching exact level; for those authenticated
calls the BFF injects the server-held Metapod access token. The browser never
supplies or receives that token.

##### Declaring multiple backend services in a release

A single widget may use several registered backend services. It declares the
service names once; endpoint paths are not duplicated in release metadata:

```json
{
   "serviceKeys": ["metadoc", "metapay", "metafin", "metaloan", "metavi"],
   "config": {}
}
```

- `serviceKeys` declares the backend dependencies and each service must already
  exist in Service Registry when the release is saved.
- Widgets use the stable relative `/api/<service>/<version>/<path>` convention;
  upstream hosts and endpoint maps never belong in release metadata.
- `config` contains non-sensitive presentation or feature settings, never
  backend URLs, API keys, cookies, or tokens.

After saving the release, open each required service and assign it to the
widget. The assignment modal shows releases that declare that service
(plus legacy assignments so they can be removed). Both declaration and
assignment are required; missing either one results in no usable route.

All sub-endpoints under an assigned service use its fixed registered target.
The upstream URL is the registered base URL followed by the unchanged public
path. For example, `/api/metafin/v1/accounts` with base URL `http://metafin`
and port `8080` becomes `http://metafin:8080/api/metafin/v1/accounts`. The
browser cannot select another host: metabase-control still resolves the host
only from the registered service record and enforces portal assignment,
service-wide methods, safe relative paths, KYC, timeout and response-size
limits. The destination backend remains the final authorization boundary for
individual business operations.

Register only the absolute base URL that precedes the public API path, such as
`https://payments.example.ir` or the Kubernetes service DNS `http://metafin`.
Do not repeat `/api/<service>` in the registered base URL. Infrastructure
DNS/Ingress resolves the hostname; a mutable ClusterIP is not application
registry data. The separate port is optional and should only override a
non-standard destination port. If omitted, the URL's explicit port or the
HTTP/HTTPS default is used.

##### Widget HTTP configuration

The widget application keeps `provideHttpClient()` and uses relative URLs. GET
requests need no special widget contract. For mutating requests, the widget's
HTTP interceptor must copy the readable `mb_csrf` cookie to `X-CSRF-Token` and
may add `X-Accept-Language` from `widgetContext.locale`. It must not add an
`Authorization` header or know the upstream address. Cookies remain same-origin
and the BFF owns token custody.

If `/files-api` is an object-storage shortcut, do not register it as a direct
MinIO/file-server route. Use the Bon3-owned API backed by Metadoc. A
separate business document service may be registered normally using its
internal DNS name; `127.0.0.1` is never a valid production destination from the
metabase-control container.

## Boundary Rules

This library **must not** import:

- Angular (`@angular/*`)
- NestJS (`@nestjs/*`)
- Mongoose
- HTTP clients
- Any application code

Keep it pure TypeScript. Every import added here becomes a transitive dependency for every widget author and every host application.

## Building

```sh
pnpm exec nx build widget-contracts
```

## Running Tests

```sh
pnpm exec nx test widget-contracts
```
