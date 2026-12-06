# Backend structure

قرارداد کامل احراز هویت، cookieها، Phone Login، Registration، Password Reset و
ماتریس دسترسی هر دو frontend در [مستند احراز هویت](../auth/authentication-authorization.md) نگهداری
می‌شود.

`metabase-control` is a modular NestJS application organized by business
capability:

- `auth`: `access` (guards, decorators, roles, access tokens), `session`
  (portal/control sign-in, cookies, server-held Metapod sessions),
  `control-users`, `portal-accounts`, `user-theme` and `integration`
  (Metapod, MetaTi clients).
- `portal`: `catalog`, `channels`, `pages`, `service-hub`, `widget-releases`,
  `routing`, `intents`, `activity` and `common` (resolver guard, audience
  policy, viewer claims).
- `widgets`: widget releases, versions and service contracts.
- `service-registry`: microservices (the upstream targets the proxy forwards
  to) and the render cache, shared by portal, proxy and administration.
- `proxy`: thin transport controller, route and widget-access services, and the
  bounded `upstream` forwarder (request, response, telemetry).
- `administration`: cross-domain admin endpoints and orchestration, including
  `/admin/services`, which manages a service's target and contract as one unit
  (see "Services" below).
- `observability`: `http-response` (envelope, error filter, messages),
  `logging`, `request-context`, health, error log and component versions.
- `shared`: application errors, `object-storage` (Metadoc) and shared cache.

Every feature folder splits its files by type, so a folder never shows a mix of
unrelated files:

```text
portal/catalog/
  controller/   HTTP only: DTO in, use case call, response out
  service/      use cases and cross-repository consistency
  repository/   x.repository.ts (abstract class, DI token)
                x.repository.impl.ts (XRepositoryImpl, Mongoose)
  dto/          class-validator transport DTOs
  policy/       pure business rules
  helper/       small pure utilities
  spec/         specs and *.test-helpers.ts fixtures
```

Other type folders (`facade/`, `mapper/`, `guard/`, `decorator/`, `pipe/`,
`client/`, `interceptor/`, `middleware/`, `filter/`) are added only when the
feature has such files. Module files and `schema/` stay at the module root.

- Consumers inject the abstract repository; the module binds it with
  `{ provide: XRepository, useClass: XRepositoryImpl }`.
- Repositories own database access only; business rules live in services or
  `*.policy.ts` functions.
- Inject Nest's `Logger`; never `console.*` or `new Logger()`.
- Stable API contracts remain framework-free in `libs/control/contracts`.

Do not recreate a cross-feature `control` module or duplicate schemas and
repositories. Export the smallest provider API from the owning feature instead.
Use `ApplicationError` for expected framework-independent failures and map it
once in the global error filter. Nest HTTP exceptions belong at guards,
controllers, or other transport boundaries.

Keep feature dependencies one-way:

```text
Widgets   ServiceRegistry   Observability
   ↑        ↑     ↑
Portal ─────┘     │      Auth
   ↑              │       ↑
   └──── Proxy ───┴───────┘

Administration / Bootstrap = composition roots
```

Do not use `forwardRef()` to hide a cycle. Move genuine cross-domain
orchestration to a facade or composition module. A facade is appropriate when
one use case coordinates multiple repositories or adapters; do not add one as a
pass-through wrapper around a single repository.

## Production container

The backend build is a deployable Webpack artifact. Workspace libraries are
bundled, while standard Node dependencies remain external and are installed
from the locked minimal manifest in `runtime/`.

Build and start:

```bash
docker build -f apps/metabase-control/Dockerfile -t metabase-control:latest .
docker compose -f docker-compose.production.yml up -d
```

Production configuration is supplied through the container environment. Do not
copy `.env/.local` or secrets into the image. Required variables are validated
at startup and Compose uses `${VARIABLE:?required}` for mandatory values.

- Liveness: `GET /api/healthz`
- Readiness: `GET /api/readyz`
- Swagger is disabled by default in production Compose.
- The container has no writable artifact volume. Widget and branding objects
  are stored through Metadoc.
- MongoDB, Redis, Metapod, and object storage should use internal or managed
  endpoints; do not use `127.0.0.1` for dependencies from inside a container.

## Metadoc object-storage service

Portal logos and widget release artifacts are sent to `metadoc`.
`metabase-control` does not connect to MinIO/S3, create buckets, or hold storage
credentials. Metadoc owns those details.
Authentication-page assets belong to each `authentication` widget and are
published from that widget's independent repository.

```dotenv
METADOC_BASE_URL=http://127.0.0.1:4400
METADOC_API_KEY=inject-from-secret-manager
METADOC_API_PREFIX=/v1
METADOC_TIMEOUT_MS=300000
METADOC_MAX_READ_BYTES=31457280
METADOC_MAX_UPLOAD_BYTES=31457280
METADOC_MAX_METADATA_BYTES=65536
```

`portal-shell` هدر `X-Accept-Language` را از locale فعال (`fa` یا `en`) روی هر
درخواست `/api` می‌گذارد. backend آن را در request context normalize و برای
Metapod، Metadoc و سرویس‌های proxyشده propagate می‌کند؛ fallback ثابت `fa` است
و تنظیم زبان سراسری در env وجود ندارد.

Upload metadata and the opaque Metadoc `refId` are persisted in the
`object_assets` MongoDB collection. Portal and widget contracts keep only the
local stable `assetId`; presigned URLs are never persisted.

The upstream HTTP contract and security requirements are documented in
[`docs/metadoc/README.md`](../metadoc/README.md).

## Services

A service is what widgets call through the proxy at
`/api/{key}/{version}/{path}`. It is stored as two records that
`/admin/services` keeps consistent; no other admin API writes them:

| Record   | Collection                | Holds                                                       |
| -------- | ------------------------- | ----------------------------------------------------------- |
| target   | `microserviceentities`    | `key`, `url` (with `http(s)://`), optional `port`           |
| contract | `servicecontractentities` | `methods`, `ownerWidgetIds`, `status`, labels, descriptions |

- The proxy resolves the target by key and authorizes with the union of the
  service's active contracts (`activePolicyForService`): allowed methods, owner
  widgets placed on the portal page, KYC and the Metapod token.
- A widget release lists the services it calls in `serviceKeys`; each must
  exist. Saving or activating an active release adds the widget to those
  contracts' `ownerWidgetIds`. Owners are only added, so links changed by hand
  in the registry are never undone.
- MongoDB may run without a replica set, so writes are ordered instead of
  transactional: create writes the target and then the contract (rolling the
  target back on failure); delete removes the contract and then the target
  unless another contract still exposes it. An interrupted write leaves at most
  an orphaned target, which the next create with that key adopts.
- A service flagged `refreshesSession` (KYC, identity) reissues the user's
  access token after every successful change made through it (non-GET, 2xx):
  the BFF reloads the profile from Metapod (`PortalSessionRefreshService`)
  and sets `mb_access` and the readable `mb_viewer` fingerprint on that
  response. Pages, menus and services are filtered by the token's KYC level,
  so they follow at once; the portal notices the changed `mb_viewer`
  (Cookie Store API, or on the next navigation) and reloads its per-user
  data. A failed reload is logged and never fails the change itself.
- `key`, `url` and `methods` are validated on write; a target without a scheme
  would make every proxy call fail with `proxy_target_invalid`.
- The former proxy-rule records (`proxyentities`) and their Redis table were
  never read by the proxy and have been removed from the code. The collection
  and the `METABASE_PROXY_REDIS_KEY` variable are left untouched and are no
  longer required.

## Tabular file conversion

`POST /api/portal/tabular-files/convert` turns an uploaded `.xlsx` or `.csv`
(multipart field `file`, maximum 2 MiB) into JSON, so a widget can send its
backend rows instead of a spreadsheet. Any signed-in viewer may call it; it needs
no service assignment and is CSRF-exempt because it changes nothing.

```json
{ "format": "xlsx", "rows": [{ "rowNumber": 2, "cells": ["1000", "2500000"] }] }
```

- The first sheet is read and blank rows are dropped. Every cell is text; there
  is no header handling, so the widget decides what each column means.
- Nothing is stored or logged. Limits are in `tabular-file.limits.ts`: 8 MiB of
  unpacked workbook, 5000 rows, 50 columns, 20 files per user per minute.
- A numeric cell of 16 or more digits refuses the file
  (`tabular_file_number_precision_lost`): Excel has already rounded it, and a
  rounded account number must never reach a payment. A DTD refuses the file too.

## Page writes

The only page-authoring API is `/api/admin/page-layout`. The locale-scoped
portal API exposes viewer reads (`/pages/:pageName/rendered` and `/menus`), but
does not create, update, assign widgets to, or publish pages.

Deletion is reference-safe. A page referenced by a service-menu item or by the
left/right action-bar action of another draft or published page is rejected
with `page_used_in_service_menu` or `page_used_in_action_bar`. A successful
page deletion also removes its localized route-metadata records. Widget-release
deletion checks authentication assignments, draft and published page slots,
service-menu items and service contracts. Deleting a release removes its
matching legacy `widget_version`; deleting the final release also removes the
legacy `widget_binding` records for that widget.

## Page action bar

`schema.actionBar` holds the page header: `title`, `fixed`, an optional `logo`
(`{ url, type: 'static' | 'lottie', replayIntervalSeconds?, speed? }`) and the
`left`/`right` shortcuts (`{ iconUrl, iconType?, pageName, badge? }`). A badge
is `{ source: 'intent', key, style: 'count' | 'dot' }`, set by widgets with the
`portal.action-bar.badge` host intent, or `{ source: 'service', serviceKey,
path, field, style, refreshSeconds? }`, read by the portal with GET through the
proxy. Key, path and field rules are in `libs/control/validators`
(`action-bar-badge.ts`); `refreshSeconds` is 30–3600.

The proxy normally serves a service only to the widgets it is assigned to. In
addition, a GET of exactly `path` on `serviceKey` is allowed when a live,
published page's action bar has that service badge, with the page audience and
KYC rules (`actionBarProxyAccess`). Other methods and paths of the service stay
widget-only. No data migration is required: existing action bars have no badge.

قرارداد آپلود، `iconType`، سازگاری دادهٔ قدیمی و ترتیب انتشار آیکن صفحه در
[سند آیکن صفحه](page-icons.md) نگهداری می‌شود.

Saving a draft updates only that page's draft and supplied metadata. Visibility,
activation and deletion also update only the targeted page; they do not replace
the portal's pages array. Routes are added with `$addToSet`. Publishing checks
the current draft and version before copying the draft and incrementing its
version. Concurrent creation/deletion or a changed publication snapshot returns
HTTP 409 `page_changed`; reload the page before retrying. No data migration is
required.
