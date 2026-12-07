# Development, stage, and production environments

سه application اصلی workspace configuration هم‌نام دارند:

| Application           | Development                  | Stage                  | Production                 |
| --------------------- | ---------------------------- | ---------------------- | -------------------------- |
| `portal-shell`        | debug build، source map کامل | optimized + hidden map | optimized، بدون source map |
| `bon3-control-portal` | debug build، source map کامل | optimized + hidden map | optimized، بدون source map |
| `bon3-control`        | TypeScript source map        | hidden/server map      | بدون source map            |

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
pnpm exec nx build bon3-control-portal --configuration=stage
pnpm exec nx build bon3-control --configuration=stage
```

## Runtime configuration

Frontendها secret یا hostname محیط را داخل bundle نگه نمی‌دارند. در stage و
production همه درخواست‌ها relative و از `/api` عبور می‌کنند؛ APISIX/ingress
آن‌ها را به `bon3-control` همان محیط می‌رساند. تنظیمات portal و tenant نیز
از API runtime دریافت می‌شوند. بنابراین promotion همان artifact frontend بین
stage و production ممکن است؛ build stage فقط source map پنهان برای عیب‌یابی
دارد.

Portal Shell هنگام startup تنظیمات عمومی Elastic RUM را از متغیرهای
`ELASTIC_RUM_*` به `/config/observability.json` render می‌کند. آدرس server باید
endpoint عمومی RUM پشت ingress باشد و هیچ credential یا endpoint جست‌وجوی
Elastic نباید در frontend قرار بگیرد. سرویس‌های backend از متغیرهای `OTEL_*`
استفاده می‌کنند و فقط به OTLP Collector داخلی متصل می‌شوند.

Backend از `BON3_ENVIRONMENT` استفاده می‌کند:

- `development`: validation محیطی permissive برای اجرای local؛
- `stage`: تمام الزام‌های امنیتی production، همراه با امکان Swagger داخلی؛
- `production`: validation سخت‌گیرانه و Swagger خاموش.

برای نصب تازه سه فایل `env/bon3-control.env`، `env/bon3-control-portal.env` و
`env/portal-shell.env` را با تنظیمات همان محیط بسازید. برای BFF، نمونهٔ همان محیط را در `env/bon3-control.env` کپی کنید.

- [توسعه](bon3-control.development.env.example)
- [استیج](bon3-control.stage.env.example)
- [تولید](bon3-control.production.env.example)

مقدارهای داخل `<…>` را پیش از اجرا جایگزین کنید. برای هر نصب، دو مقدار مستقل
برای `BON3_AUTH_SECRET` و `BON3_GATEWAY_SHARED_SECRET` با `openssl rand -base64 48`
و کلید `BON3_TOKEN_ENCRYPTION_KEY` را با `openssl rand -base64 32` تولید کنید.
secret کلاینت realm، کلیدهای دسترسی bucket خصوصی، اطلاعات MongoDB و URL کامل Redis
را از مالک سرویس یا secret manager همان محیط بگیرید. دامنه‌ها، شبکه‌های مجاز،
نام replica set و تعداد پراکسی‌های مورد اعتماد را با استقرار تطبیق دهید.
برای MongoDB دیتابیس تازه انتخاب کنید و [ایندکس‌ها](mongodb-indexes.md) را بسازید.
نصب محلی با کانتینرها و تولید خودکار کلیدها در [راهنمای عملیات](README.md) آمده است.
[تنظیمات Keycloak](../keycloak/README.md) و [تنظیمات S3](../metadoc/README.md) جزئیات اتصال را دارند.

در stage و production مقدار `NODE_ENV=production` باقی می‌ماند تا dependencyها
در حالت production اجرا شوند؛ تمایز deployment با `BON3_ENVIRONMENT` است.
هیچ password، token یا private key واقعی نباید در این فایل‌ها commit شود.

APISIX باید ورودی‌های اعتمادپذیر را پاک و هدرهای `X-Bon3-Channel` و
`X-Bon3-Gateway-Secret` را از تنظیمات درگاه تزریق کند. پورتال‌ها و اتصال
ویجت‌ها از API ثبت می‌شوند. برای هر پورتال دارای ورود، همان شناسهٔ پورتال را
در realm و allowlist کلاینت Keycloak هم پیکربندی کنید. اگر نام پروژهٔ ارائه‌دهنده متفاوت است، نگاشت
شناسهٔ پورتال بن سه به نام پروژهٔ ارائه‌دهنده را به‌صورت یک شیء JSON در
`BON3_KEYCLOAK_PROJECT_MAP` تنظیم کنید. اگر بخش شخصیت فعال است، سرویس
`personality` و قرارداد نسخهٔ `v1` را در رجیستری به سرویس مربوط وصل کنید.

برای ساخت موبایل، `APP_PORTAL` را روی `bon3` یا `bon3-partner` و
`APP_SERVER_URL` را روی آدرس HTTPS همان پورتال بگذارید. گواهی سرور باید در
دستگاه به‌صورت عادی معتبر باشد. برای امضای Android چهار متغیر
`BON3_ANDROID_KEYSTORE`، `BON3_ANDROID_KEYSTORE_PASSWORD`،
`BON3_ANDROID_KEY_ALIAS` و `BON3_ANDROID_KEY_PASSWORD` را در CI تنظیم کنید. برای تولید و بررسی هر دو بسته، [راهنمای انتشار Android](android-release.md) را ببینید.

Stage container با overlay زیر ساخته می‌شود:

```bash
docker compose \
  -f docker-compose.production.yml \
  -f docker-compose.stage.yml \
  --env-file /secure/path/bon3-control.stage.env \
  build bon3-control
```

## Super Admin

credential مربوط به Super Admin در env هیچ محیطی قرار نمی‌گیرد. ابتدا تیم دیتابیس
indexها را طبق [ایندکس‌های MongoDB](mongodb-indexes.md) می‌سازد و سپس از شبکه
داخلی صفحه `/setup` را یک بار باز کنید.

`POST /api/auth/control/setup` فقط وقتی collection `control_users` خالی است موفق
می‌شود و در دفعات بعد بدون تغییر دیتابیس `409` می‌دهد. تغییر رمز در اولین ورود
اجباری است. API باید در gateway فقط از شبکه داخلی قابل دسترس باشد.
