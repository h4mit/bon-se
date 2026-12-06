# بن سه | Bon3

> سرعت، پایداری، یکپارچگی

بن سه یک platform workspace مبتنی بر Nx برای ساخت و اجرای پورتال‌های چندمستاجری، صفحه‌سازی پویا و انتشار widgetهای مستقل است. این workspace شامل control plane، portal runtime، قراردادها و ابزارهای موردنیاز برای پورتال‌هایی مانند Bon3 است.

این سند نقطه شروع توسعه‌دهنده است. جزئیات معماری، عملیات، امنیت و roadmap در [`docs/README.md`](docs/README.md) فهرست شده‌اند.

## وضعیت فعلی

قابلیت‌های اصلی زیر در workspace وجود دارند:

- Control API مبتنی بر NestJS برای پورتال، صفحه، layout، channel، service registry (`/admin/services`) و widget release؛
- primitive مشترک expected-revision و audit تراکنشی برای عملیات مدیریتی؛
- Control Portal داخلی با احراز هویت دیتابیسی و نقش‌های `super-admin`، `admin`، `editor` و `viewer`؛
- Portal Shell داینامیک با route عمومی `/:portalName/:lang` و صفحه `not-found` برای پورتال نامعتبر؛
- احراز هویت اختیاری و مختص هر پورتال از طریق authentication widget؛
- اتصال server-to-server به Keycloak برای login، OTP، register، password reset، refresh و `/me`؛
- widget runtime با custom element، localized bundle، SRI و shared Angular/Lit runtime؛
- حذف reference-safe صفحه و widget release با کد خطای پایدار و پاک‌سازی metadata یتیم؛
- ایزولاسیون CSS سراسری ویجت‌ها (فعال فقط هنگام mount و محدودشده به المان ویجت) و lazy load ویجت‌های صفحه با spinner؛
- loading با نوار بالای صفحه و مدیریت درخواست‌ها (اشتراک GETهای هم‌زمان، سقف هم‌زمانی، لغو با unsubscribe)؛
- ذخیرهٔ artifact در bucket خصوصی S3 از طریق BFF؛
- MongoDB برای داده‌های control plane و Redis برای cache و state توزیع‌شده؛
- buildهای جداگانه `development`، `stage` و `production` برای هر سه application اصلی؛
- Swagger داخلی، health/readiness، structured logs و error envelope دو‌زبانه.

این موارد به معنی production acceptance نهایی نیستند. کارهای باقی‌مانده و معیار خروج هر نسخه در [`docs/roadmap.md`](docs/roadmap.md) ثبت شده‌اند.

## مدل سامانه

```text
                         شبکه داخلی
┌──────────────────────────────┐
│ bon3-control-portal      │
│ authoring + administration   │
└──────────────┬───────────────┘
               │ /api، cookie، CSRF
               v
┌──────────────────────────────┐       ┌──────────────┐
│ bon3-control             │──────>│ MongoDB      │
│ control plane + BFF + proxy  │──────>│ Redis │
└───────┬──────────┬───────────┘       └──────────────┘
        │          │
        │          └──────────────> S3-compatible object storage
        └─────────────────────────> Keycloak + Bon3 realm provider
               ^
               │ /api، cookie، runtime schema
┌──────────────┴───────────────┐
│ portal-shell                 │
│ web / PWA / Capacitor host   │
└──────────────┬───────────────┘
               │ versioned browser contract
               v
        Remote/installed widgets
```

سه اصل اصلی:

```text
Control Plane تعریف و منتشر می‌کند.
Portal Runtime resolve و render می‌کند.
Widgetها فقط از قرارداد عمومی host استفاده می‌کنند.
```

## مرزهای قطعی

- `portal-shell` و `bon3-control-portal` فقط `bon3-control` را فراخوانی می‌کنند.
- Browser مستقیماً MongoDB، Redis، Keycloak یا S3 را صدا نمی‌زند.
- `bon3-control` مستقیماً به PostgreSQL، Kafka یا Elastic متصل نیست.
- Control Portal احراز هویت داخلی دارد و به Keycloak وابسته نیست.
- احراز هویت Portal Shell اختیاری است؛ نبود authentication widget نباید مانع ورود به پورتال public شود.
- هر تیم می‌تواند از Widget Kit یک مخزن مستقل با نوع `authentication` بسازد. مدیر پورتال نسخهٔ منتشرشده را انتخاب می‌کند. ویجت فعال از طریق شل به شناسهٔ نمایشی همان نشست و درخواست خروج دسترسی دارد. [راهنمای ساخت و نصب](docs/widget/widget-kit.md#independent-login-widgets)
- احراز هویت در سطح پورتال assign می‌شود و مستقل از channel است؛ انتخاب authentication widget آن را برای تمام channelهای همان پورتال فعال می‌کند.
- تم انتخابی هر کاربر احرازشده با کلید مرکب کاربر و پورتال در MongoDB نگهداری می‌شود؛ پورتال دیگر preference مستقلی دارد و حذف یک تم، کاربر را به تم پیش‌فرض جاری همان پورتال برمی‌گرداند.
- `challenge_id`، access token و refresh token متعلق به BFF هستند و در body یا storage مرورگر قرار نمی‌گیرند.
- نام پورتال هرگز hard-code نمی‌شود؛ `bon3` فقط یک مقدار داده است.
- فایل‌های تصویری authentication widget داخل bundle همان widget قرار می‌گیرند و release مستقل object-storage ندارند.
- startup هیچ portal، user، page یا widget پیش‌فرضی seed نمی‌کند.

## پروژه‌های workspace

فهرست زیر از graph فعلی Nx استخراج شده است.

### Applicationها

| Project                    | تکنولوژی                     | مسئولیت                                                                                     |
| -------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------- |
| `apps/bon3-control`        | NestJS 11                    | BFF، auth، authorization، portal catalog، page/layout، widget release، proxy، observability |
| `apps/bon3-control-portal` | Angular 22                   | پنل داخلی، کاربران، portal manager، page builder، service registry و release registry       |
| `apps/portal-shell`        | Angular 22 / PWA / Capacitor | host عمومی پورتال‌ها، route context، auth widget و runtime صفحات                            |

### Libraryها

| Project                            | مسئولیت و boundary                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| `libs/control/contracts`           | contractهای framework-free؛ بدون Angular، NestJS، Mongoose و HTTP                 |
| `libs/control/validators`          | validatorهای pure و قابل استفاده در چند محیط؛ فعلاً backend نیز مصرف‌کننده آن است |
| `libs/control/client`              | clientهای typed برای public/admin API؛ بدون state صفحه یا business rule           |
| `libs/platform/core`               | i18n، settings، HTTP، loading، errors، theme، intent و زیرساخت frontend           |
| `libs/platform/ui`                 | UI مشترک workspace روی primitives موجود                                           |
| `libs/platform/shell`              | shell، menu، portal auth host و feature composition                               |
| `libs/platform/portal-runtime`     | render صفحه/layout، slot، KYC filtering و bridge به widget runtime                |
| `libs/platform/widget-contracts`   | قرارداد browser-level بین host و widget مستقل                                     |
| `libs/platform/widget-runtime`     | script loading، SRI، custom-element lifecycle، context/config و event bridge      |
| `libs/platform/features/dashboard` | feature نصب‌شده dashboard برای reference shell                                    |
| `libs/platform/features/transfers` | feature نصب‌شده transfers برای reference shell                                    |

ذخیره/اشتراک رسید در اپ از پلاگین native `Bon3Receipt` عبور می‌کند: PNG در
Photos/گالری ذخیره می‌شود و متن/تصویر با برگهٔ سیستم به اشتراک می‌روند.
ویجت رسید در انتشار سازگار با runtime جدید می‌تواند API بومی `Bon3Receipt` را فراخوانی کند. ترتیب انتشار باینری و پذیرش دستگاه در
[راهنمای عملیات](docs/operations/README.md#ذخیره-و-اشتراک-رسید-در-native) آمده است.

### Bon3 Design System

اجزای مشترک با Lit پیاده‌سازی شده‌اند. `pnpm run design-system` کاتالوگ تعاملی را روی `http://127.0.0.1:4310` اجرا می‌کند. [راهنمای مصرف و انتشار](docs/packages/design-system.md)

### Tooling

| Path                    | مسئولیت                                                                     |
| ----------------------- | --------------------------------------------------------------------------- |
| `tools/widget-kit`      | template، validation، build و publish contract برای repository مستقل widget |
| `tools/widget-runtime`  | shared Angular/Lit browser runtime برای remote widgetها                     |
| `tools/workspace-tools` | plugin و generatorهای داخلی Nx                                              |
| `tools/mobile`          | sync/build مربوط به Capacitor، Android و iOS                                |
| `tools/i18n`            | استخراج و merge ترجمه‌های Angular                                           |
| `tools/dev`             | ابزارهای local development                                                  |

برای مشاهده وضعیت واقعی به‌جای حدس از Nx استفاده کنید:

```bash
pnpm exec nx show projects --json
pnpm exec nx show project portal-shell --json
pnpm exec nx graph --print
```

## جریان Portal Shell

### ۱. resolve پورتال

```text
request on a configured portal domain
  -> GET /api/portal/domain-context (resolved from Host)
  -> /:portalName/:lang

/:portalName/:lang
  -> GET /api/:lang/:portalName/context
  -> portal not found: /not-found
  -> portal found: evaluate channel/domain/auth capability
```

درخواست ریشه‌ی هر دامنه از روی `domains` همان portal در MongoDB resolve می‌شود؛
فایل static runtime config فقط fallback محیط local/native است و هویت production
portal را تعیین نمی‌کند. دامنه‌ی ثبت‌نشده fail-closed به `not-found` می‌رود.

`context` اولین قرارداد bootstrap است. `runtime-config`، page config و rendered layout زمانی لازم‌اند که کاربر وارد بخش اصلی پورتال شود؛ صفحه‌های intro/login/register/OTP/reset نباید برای render اولیه dashboard config را فراخوانی کنند.

### ۲. احراز هویت اختیاری

```text
portal has no active authentication release
  -> public portal; continue to requested page

portal has active authentication release
  -> host localized auth bundle
  -> login/register/reset routes are owned by that widget
  -> after successful OTP, open portal page
  -> first portal page calls /api/auth/portal/me
```

routeهای auth فعلی:

```text
/:portalName/:lang/intro
/:portalName/:lang/login
/:portalName/:lang/register
/:portalName/:lang/otp
/:portalName/:lang/forgot-password
```

فعال‌بودن هر route از auth configuration همان پورتال می‌آید. flow Bon3 نباید به‌صورت component ثابت داخل Portal Shell توسعه داده شود؛ آن flow یک release با `kind: authentication` است که در Control Portal به Bon3 assign می‌شود.

### ۳. runtime صفحه

پس از resolve context و authorization:

```text
page route
  -> rendered page schema
  -> permission/KYC filtering
  -> layout sections and slots
  -> resolve widget release
  -> load localized bundle with SRI
  -> inject widgetContext/widgetConfig
```

در تعریف هر پورتال، `kycChecks` مشخص می‌کند KYC در کدام مرزها اعمال شود:
`route` برای guard پوسته، `layout` برای page/menu/layout و `proxy` برای
سرویس‌های ویجت. مقدار `/me.data.kyc_level` منبع تصمیم است. هر page و هر item
در Page Builder یک `kycVisibility` صریح دارد:

- `all`: در هر دو سطح `registered` و `verified` نمایش داده می‌شود؛
- `registered`: فقط تا پیش از تکمیل احراز هویت نمایش داده می‌شود؛
- `verified`: فقط پس از تکمیل احراز هویت نمایش داده می‌شود.

layoutهای قدیمی بدون migration اجباری پشتیبانی می‌شوند:
`allowWithoutKyc: true` معادل `all` و مقدار `false` یا غایب معادل
`verified` است. policy صفحه هم در منو و هم در دسترسی مستقیم به route اعمال
می‌شود؛ policy آیتم در rendered layout و proxy سرویس enforce می‌شود.

مجوز نمایش widget مجوز اجرای عملیات بانکی نیست؛ backend مقصد باید عملیات حساس را دوباره authorize کند.

## جریان احراز هویت Portal

Browser فقط endpointهای BFF را صدا می‌زند:

```text
username + password
  -> POST /api/auth/portal/start
  -> bon3-control calls the Keycloak realm provider
  -> challenge_id sealed in HttpOnly cookie

OTP (5 digits)
  -> POST /api/auth/portal/verify-otp
  -> BFF reads challenge cookie
  -> access/refresh tokens encrypted server-side
  -> authenticated session cookie returned

first protected portal page
  -> GET /api/auth/portal/me
  -> roles, permissions, resources and kyc_level
```

Login verify از `/bon3/auth/verify` و registration verify از `/bon3/auth/register/verify` استفاده می‌کند. `/me` یک call مستقل بعد از login است و داخل verify اجرا نمی‌شود.

جزئیات request/response، cookieها، refresh/logout و قرارداد Keycloak در [مستند auth](docs/auth/authentication-authorization.md) قرار دارد.

## احراز هویت Control Portal

Control Portal فقط login داخلی `phone/password` دارد:

```text
GET  /api/auth/control/setup
POST /api/auth/control/setup
POST /api/auth/control/login
GET  /api/auth/control/me
PUT  /api/auth/control/password
POST /api/auth/logout
```

- اولین `super-admin` فقط وقتی collection `control_users` خالی است از صفحه `/setup` ساخته می‌شود.
- credential اولیه در env یا source code قرار نمی‌گیرد.
- password با salt تصادفی و scrypt hash می‌شود.
- access داخل cookie `HttpOnly` است و mutationها CSRF می‌خواهند.
- کاربران بعدی از صفحه کاربران ساخته و در MongoDB ذخیره می‌شوند.
- admin منوی کاربران را می‌بیند؛ فقط super-admin mutation کاربر انجام می‌دهد.

| Role          | Permissions اصلی                                               |
| ------------- | -------------------------------------------------------------- |
| `super-admin` | همه دسترسی‌ها، شامل `users.manage`                             |
| `admin`       | مدیریت پورتال و مشاهده کاربران، بدون mutation کاربران          |
| `editor`      | `pages.read`, `pages.write`, `widgets.write`, `intent.publish` |
| `viewer`      | `pages.read`                                                   |

مخفی‌کردن route یا button در Angular فقط UX است؛ backend همان permission را enforce می‌کند.

## مدل Widget

Remote widget در production در repository مستقل ساخته می‌شود و نقطه اتصال آن custom element است. import مستقیم از application یا internal workspace ممنوع است.

برای ساخت repository جدید:

```bash
pnpm run widget-kit:create
```

برای authentication widget production خروجی نهایی دقیقاً سه artifact پلتفرمی است:

```text
<widget-id>.fa.js
<widget-id>.en.js
<widget-id>.release.json
```

- هر bundle احراز هویت باید حداکثر `100 KiB` باشد.
- PNGها و سایر presentation assetها در bundle جاسازی می‌شوند.
- SRI باید با bytes فایل منتشرشده یکسان باشد.
- Angular، RxJS و اجزای Bon3 از shared runtime استفاده می‌شوند و نباید در هر widget تکرار شوند.
- widget APIها را relative از `/api` و با host interceptor صدا می‌زند.

جریان release:

```text
build independent widget
  -> import release metadata in Control Portal
  -> upload localized artifacts through bon3-control
  -> bon3-control writes to a private S3 bucket
  -> activate release
  -> assign content widget to page slot
     or assign authentication widget to portal
```

راهنمای کامل: [Widget Kit](docs/widget/widget-kit.md).

## داده و integrationها

| سیستم    | مالکیت                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------- |
| MongoDB  | portal catalog، pages/layout، releases، control users، session metadata، user portal theme و audit |
| Redis    | runtime cache، invalidation، rate limit و state موقت توزیع‌شده                                     |
| Keycloak | هویت کاربران پورتال، OTP، token، role/group/resource/scope و `/me`                                 |
| S3       | نگهداری فایل‌ها و artifactها در bucket خصوصی                                                       |
| APISIX   | TLS، routing، trusted channel headers، network policy و edge rate limit                            |

`uploads/widgets` فقط development convenience است. production volume یا credential ذخیره‌سازی مستقیم ندارد.

## اجرای محلی

برای اجرای کامل، Node.js شاخهٔ `26.x` یا نسخهٔ `24.15.0` به بالا از شاخهٔ ۲۴ را نصب کنید. همچنین به نسخهٔ pnpm ثبت‌شده در `packageManager`، Docker با کانتینرهای لینوکسی و Compose دارای گزینهٔ `--wait-timeout` نیاز دارید.

لانچر برای MongoDB، Redis، Keycloak و S3 تنظیمات محلی می‌سازد. برای دریافت کد پنج‌رقمی، درگاه پیامک را به Keycloak متصل کنید. [اجرای محلی](docs/operations/README.md#اجرای-development-محلی) · [پیکربندی Keycloak و پیامک](docs/keycloak/README.md)

```bash
pnpm run dev
```

این دستور پیش‌نیازها را بررسی و وابستگی‌ها را از lockfile نصب می‌کند. بعد از آماده‌شدن replica set و Redis، هر سه برنامه اجرا می‌شوند و با آماده‌شدن API و دو رابط وب، صفحه‌ها در مرورگر باز می‌شوند. برای بررسی پیش‌نیازها به‌تنهایی `pnpm run dev:check` را اجرا کنید. اگر MongoDB و Redis را جداگانه مدیریت می‌کنید، `pnpm run start:all` فقط برنامه‌ها را اجرا می‌کند.

برای مدیریت مستقل زیرساخت development:

```bash
docker compose up -d --build
docker compose ps
docker compose down
```

volumeهای MongoDB و Redis با `docker compose down` حفظ می‌شوند. reset کامل و غیرقابل
بازیابی فقط با دستور صریح مستندشده در راهنمای عملیات انجام می‌شود.

| Application    | URL پیش‌فرض                                                     |
| -------------- | --------------------------------------------------------------- |
| Portal Shell   | `http://127.0.0.1:4200`                                         |
| Control API    | `http://127.0.0.1:4301`                                         |
| Control Portal | `http://127.0.0.1:4303`                                         |
| Swagger داخلی  | `http://127.0.0.1:4301/api/docs` در صورت `SWAGGER_ENABLED=true` |

اجرای مستقل:

```bash
pnpm run start:shell
pnpm run start:control-api
pnpm run start:control-portal
```

در محیط‌هایی که Nx plugin worker محدود است:

```bash
NX_DAEMON=false NX_ISOLATE_PLUGINS=false pnpm exec nx test bon3-control
```

## محیط‌ها و build

سه configuration رسمی داریم:

```bash
pnpm run build:environment:development
pnpm run build:environment:stage
pnpm run build:environment:production
```

| Environment   | رفتار                                                        |
| ------------- | ------------------------------------------------------------ |
| `development` | debug، source map کامل و defaultهای local                    |
| `stage`       | optimization و الزام‌های امنیتی production، source map خصوصی |
| `production`  | optimization کامل، بدون public source map و Swagger خاموش    |

Frontendها از URL نسبی `/api` استفاده می‌کنند؛ hostname و secret محیط نباید داخل bundle باشد. Backend در stage/production configuration را fail-fast validate می‌کند.

نمونه envها و promotion policy در [`docs/operations/environments.md`](docs/operations/environments.md) است. آخرین اندازه bundleها در [`docs/operations/build-size-report.md`](docs/operations/build-size-report.md) ثبت شده است.

## Quality gate

قبل از push کل workspace را با یک دستور بررسی کنید (Prettier، ESLint بدون هیچ warning و type-check):

```bash
pnpm run verify
```

ESLint در production gate سخت‌گیر است:

- هر target lint (چه `lint` و چه `eslint:lint` در Nx) با `--max-warnings=0` اجرا می‌شود؛ warning هم مثل error build را fail می‌کند.
- `any`، non-null assertion (`!`)، `console.log`، `alert`، `debugger`، reassign پارامتر و فایل بیش از ۵۰۰ خط ممنوع است (در `*.spec.ts` و `*.test-helpers.ts` فقط `any`/`!`/طول فایل آزاد است).
- در backend (`bon3-control`) قواعد type-aware (`no-unsafe-*`، `require-await`، `no-floating-promises`) و قواعد NestJS (DI، DTO validation، ترتیب metadata) error هستند و `console` کاملاً ممنوع است؛ از `Logger` استفاده کنید.
- templateهای Angular قواعد recommended و accessibility را دارند.
- formatting فقط کار Prettier است (`pnpm run prettier:check`).
- `tools/widget-kit/angular-routing-template` subtree مخزن widget-kit است و با config خودش در همان مخزن lint می‌شود.

hook `pre-commit` (lint-staged) فقط فایل‌های staged را با ESLint (`--fix --max-warnings=0`) و Prettier اصلاح می‌کند و type-check کامل می‌گیرد؛ به فایل‌های unstaged دست نمی‌زند.

`postinstall` یک patch کوچک (`tools/patches/tinyexec-utf8.mjs`) روی `tinyexec` اعمال می‌کند: بدون آن، lint-staged متن فارسی را هنگام مقایسه diff خراب decode می‌کند و تغییرات unstaged فایل‌های فارسی (مثل `docs/roadmap.md`) را به commit اضافه می‌کند.

همه taskها از Nx اجرا می‌شوند:

```bash
pnpm exec nx lint <project>
pnpm exec nx test <project>
pnpm exec nx build <project> --configuration=production --skip-nx-cache
```

برای تغییر چند پروژه:

```bash
pnpm exec nx affected -t lint eslint:lint
pnpm exec nx affected --target=test
pnpm exec nx affected --target=build --configuration=production
```

Gate متناسب با ریسک باید شامل موارد زیر باشد:

1. format/diff check؛
2. lint پروژه‌های affected؛
3. unit/contract test؛
4. production build؛
5. auth/authorization failure paths؛
6. widget lifecycle، cleanup، SRI و bundle-size؛
7. migration و acceptance در تغییرات production.

GitHub workflow جزو این repository نیست. سیستم CI تیم عملیات می‌تواند همین commandهای مستقل از provider را اجرا کند.

## Production و عملیات

Backend image:

```bash
docker build -f apps/bon3-control/Dockerfile -t bon3-control:<version> .
docker compose --env-file /secure/path/bon3-control.production.env \
  -f docker-compose.production.yml up -d
```

Health:

```text
GET /api/healthz
GET /api/readyz
```

قبل از اولین rollout production:

ایندکس‌های MongoDB را تیم دیتابیس طبق
[`docs/operations/mongodb-indexes.md`](docs/operations/mongodb-indexes.md) می‌سازد. سپس:

```bash
pnpm run acceptance:production
```

KYC پورتالی که KYC مستقل دارد (مثلاً متاتی) از فرم مدیریت پورتال در Control
Portal خاموش می‌شود.

جزئیات backup/restore، secret rotation، APISIX، monitoring، rollback و incident response در [`docs/operations/README.md`](docs/operations/README.md) است.

## مستندات

| موضوع                    | سند                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| فهرست کل مستندات         | [`docs/README.md`](docs/README.md)                                                         |
| معماری و تصمیم‌ها        | [`docs/architecture/README.md`](docs/architecture/README.md)                               |
| auth و authorization     | [Authentication and authorization](docs/auth/authentication-authorization.md)              |
| Control Portal           | [Control Portal](docs/apps/bon3-control-portal.md)                                         |
| Portal identity provider | [`docs/keycloak/README.md`](docs/keycloak/README.md)                                       |
| S3 object storage        | [`docs/metadoc/README.md`](docs/metadoc/README.md)                                         |
| Native widget storage    | [`docs/architecture/widget-secure-storage.md`](docs/architecture/widget-secure-storage.md) |
| environment و عملیات     | [`docs/operations/README.md`](docs/operations/README.md)                                   |
| roadmap و sprintها       | [`docs/roadmap.md`](docs/roadmap.md)                                                       |
| قواعد مهندسی و agent     | [`docs/engineering/agent-guidelines.md`](docs/engineering/agent-guidelines.md)             |

## Roadmap خلاصه

- `v0.9 / Sprint 1`: تثبیت قرارداد Keycloak و S3، E2E کامل auth و stage acceptance؛
- `v0.9 / Sprint 2`: تکمیل authoring/publish، audit و rollback عملیاتی؛
- `v0.10 / Sprint 3`: سخت‌سازی widget release، cleanup، canary و contract compatibility؛
- `v0.10 / Sprint 4`: PWA/Android/iOS، secure native bridge و آماده‌سازی biometric؛
- `v1.0`: production acceptance، restore drill، SLO/alerts و rollout کنترل‌شده؛
- `v1.x`: observability پیشرفته، release automation و multi-portal scale؛
- `v2`: قابلیت‌های multi-region/event-driven فقط در صورت نیاز اثبات‌شده.

نسخه دقیق، owner، dependency و Definition of Done هر sprint در [`docs/roadmap.md`](docs/roadmap.md) نگهداری می‌شود.

## قواعد مشارکت

- قبل از تغییر معماری، [`AGENTS.md`](AGENTS.md) و [`docs/engineering/agent-guidelines.md`](docs/engineering/agent-guidelines.md) را بخوانید.
- برای کارهای این repository از skill پروژه‌ای [`bon3-workspace-engineer`](.agents/skills/bon3-workspace-engineer/SKILL.md) استفاده کنید.
- قرارداد public را بدون migration/versioning تغییر ندهید.
- secret، token، password، OTP، PII و internal stack trace را commit یا log نکنید.
- تغییر business data با seed startup ممنوع است؛ داده از API/migration کنترل‌شده ساخته می‌شود.
- تغییرات را کوچک، task-based و همراه verification متناسب commit کنید.

## Portal communications

اعلان و پیام گفتگو از طریق mailbox پایدار MongoDB و اتصال مشترک SSE در Shell دریافت می‌شوند. طرف گفتگو عمومی است و می‌تواند بات، اپراتور یا سرویس داخلی باشد. فعال‌سازی میزبان با feature flag `communications` است؛ نوشتن پیام به MongoDB replica set و ایندکس‌های بررسی‌شده نیاز دارد. [معماری و قرارداد](docs/architecture/communications.md) و [راه‌اندازی](docs/operations/communications.md).

دسترسی ارتباطات در host بر اساس release نصب‌شده کنترل می‌شود: `widget-chat-*` نسخه‌دار فقط عملیات/رویداد چت و `widget-notifications-*` نسخه‌دار فقط عملیات/رویداد اعلان را دریافت می‌کند. هویت payload پذیرفته نمی‌شود و دسترسی نمونهٔ قدیمی با unmount یا تعویض ویجت باطل می‌شود.
