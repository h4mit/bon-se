# Development, stage, and production environments

سه application اصلی workspace configuration هم‌نام دارند:

| Application               | Development                  | Stage                  | Production                 |
| ------------------------- | ---------------------------- | ---------------------- | -------------------------- |
| `portal-shell`            | debug build، source map کامل | optimized + hidden map | optimized، بدون source map |
| `metabase-control-portal` | debug build، source map کامل | optimized + hidden map | optimized، بدون source map |
| `metabase-control`        | TypeScript source map        | hidden/server map      | بدون source map            |

گزارش اندازهٔ آخرین build در
[`build-size-report.md`](./build-size-report.md) نگهداری می‌شود.

## Build commands

```bash
pnpm run build:environment:development
pnpm run build:environment:stage
pnpm run build:environment:production
```

یا برای یک application:

```bash
pnpm exec nx build portal-shell --configuration=stage
pnpm exec nx build metabase-control-portal --configuration=stage
pnpm exec nx build metabase-control --configuration=stage
```

## Runtime configuration

Frontendها secret یا hostname محیط را داخل bundle نگه نمی‌دارند. در stage و
production همه درخواست‌ها relative و از `/api` عبور می‌کنند؛ APISIX/ingress
آن‌ها را به `metabase-control` همان محیط می‌رساند. تنظیمات portal و tenant نیز
از API runtime دریافت می‌شوند. بنابراین promotion همان artifact frontend بین
stage و production ممکن است؛ build stage فقط source map پنهان برای عیب‌یابی
دارد.

Portal Shell هنگام startup تنظیمات عمومی Elastic RUM را از متغیرهای
`ELASTIC_RUM_*` به `/config/observability.json` render می‌کند. آدرس server باید
endpoint عمومی RUM پشت ingress باشد و هیچ credential یا endpoint جست‌وجوی
Elastic نباید در frontend قرار بگیرد. سرویس‌های backend از متغیرهای `OTEL_*`
استفاده می‌کنند و فقط به OTLP Collector داخلی متصل می‌شوند.

Backend از `METABASE_ENVIRONMENT` استفاده می‌کند:

- `development`: validation محیطی permissive برای اجرای local؛
- `stage`: تمام الزام‌های امنیتی production، همراه با امکان Swagger داخلی؛
- `production`: validation سخت‌گیرانه و Swagger خاموش.

نمونه‌ها:

- `metabase-control.development.env.example`
- `metabase-control.stage.env.example`
- `metabase-control.production.env.example`

در stage و production مقدار `NODE_ENV=production` باقی می‌ماند تا dependencyها
در حالت production اجرا شوند؛ تمایز deployment با `METABASE_ENVIRONMENT` است.
هیچ password، token یا private key واقعی نباید در این فایل‌ها commit شود.

Stage container با overlay زیر ساخته می‌شود:

```bash
docker compose \
  -f docker-compose.production.yml \
  -f docker-compose.stage.yml \
  --env-file /secure/path/metabase-control.stage.env \
  build metabase-control
```

## Super Admin

credential مربوط به Super Admin در env هیچ محیطی قرار نمی‌گیرد. ابتدا تیم دیتابیس
indexها را طبق [ایندکس‌های MongoDB](mongodb-indexes.md) می‌سازد و سپس از شبکه
داخلی صفحه `/setup` را یک بار باز کنید.

`POST /api/auth/control/setup` فقط وقتی collection `control_users` خالی است موفق
می‌شود و در دفعات بعد بدون تغییر دیتابیس `409` می‌دهد. تغییر رمز در اولین ورود
اجباری است. API باید در gateway فقط از شبکه داخلی قابل دسترس باشد.
