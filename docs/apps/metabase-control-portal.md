# Bon3 Control Portal

پنل داخلی مدیریت پورتال‌ها، صفحه‌ها و widget releaseهاست. این application برای
اینترنت عمومی نیست و هیچ ارتباطی با Metapod یا Keycloak ندارد.

## صفحه‌ساز

آیکن صفحه فقط در همین بخش می‌تواند تصویر یا فایل `.lottie` باشد؛ قرارداد API،
پیش‌نمایش و rollback آن در [سند آیکن صفحه](page-icons.md) آمده است.

تنظیمات صفحه و انتخاب‌گر ویجت کامپوننت‌های مستقل با استایل محلی هستند. تنظیمات
از همان `PageLayoutBuilderStore` صفحه‌ساز استفاده می‌کند؛ بستن پنجره، مقادیر فرم
را از بین نمی‌برد. انتخاب‌گر فقط انتخاب یا لغو را اعلام می‌کند و صفحه‌ساز جای‌گذاری
ویجت را انجام می‌دهد. بودجهٔ هر استایل کامپوننت در production همچنان `20 kB` است.

## احراز هویت

Frontend فقط API داخلی زیر را صدا می‌زند:

```text
POST /api/auth/control/login   { "phone", "password" }
GET  /api/auth/control/me
PUT  /api/auth/control/password
POST /api/auth/logout         {} + X-CSRF-Token
```

ورود OTP، registration، forgot-password و refresh token برای Control Portal
وجود ندارند. این flowها فقط متعلق به remote authentication widgetهای
`portal-shell` هستند.

توکن داخلی در response یا Local Storage قرار نمی‌گیرد. backend یک JWT داخلی را
داخل cookie `HttpOnly` قرار می‌دهد، mutationها با CSRF محافظت می‌شوند و پاسخ‌های
auth با `Cache-Control: no-store` برمی‌گردند.

## کاربران دیتابیسی و راه‌اندازی اولیه

کاربران در MongoDB و collection مستقل `control_users` نگهداری می‌شوند؛ این
اطلاعات با userهای Portal Shell یا Metapod مشترک نیست. اولین Super Admin از
صفحه `/setup` و سرویس یک‌بارمصرف `POST /api/auth/control/setup` ساخته می‌شود.
این مسیر فقط تا زمانی باز است که collection کاربران کاملاً خالی باشد و سپس با
`409` بسته می‌شود. backend رمز را با scrypt و salt تصادفی hash می‌کند و تغییر
رمز در اولین ورود اجباری است. setup باید در gateway فقط از شبکه داخلی قابل
دسترسی باشد. هیچ credential یا bootstrap secretای در env قرار نمی‌گیرد.

| Role          | دسترسی کاربران                                                 |
| ------------- | -------------------------------------------------------------- |
| `super-admin` | مشاهده و مدیریت کاربران و همه امکانات پنل                      |
| `admin`       | مشاهده کاربران و مدیریت پورتال؛ بدون ایجاد/ویرایش کاربران      |
| `editor`      | `pages.read`, `pages.write`, `widgets.write`, `intent.publish` |
| `viewer`      | فقط `pages.read`                                               |

منوی «کاربران» فقط با `users.read` برای admin و super-admin نمایش داده می‌شود.
تمام mutationهای آن به `users.manage` نیاز دارند که فقط Super Admin دارد. حذف
کاربر hard-delete نیست و حساب inactive می‌شود تا audit و rollback عملیاتی ممکن
بماند.

## محدودیت شبکه

`METABASE_CONTROL_ALLOWED_IPS` allowlist مسیرهای زیر است:

```text
/api/auth/control/*
/api/admin/*
/api/docs/*
```

نمونه:

```dotenv
METABASE_CONTROL_ALLOWED_IPS=10.0.0.0/8,172.16.0.0/12
```

APISIX نیز باید همین مسیرها و خود static assets اپ Control Portal را فقط روی
route داخلی منتشر کند. `METABASE_TRUST_PROXY_HOPS` باید دقیقاً با تعداد proxyهای
قابل اعتماد برابر باشد تا IP موجود در `X-Forwarded-For` قابل جعل نباشد. APIهای
`portal-shell` عمداً با این allowlist مسدود نمی‌شوند.

## Portal authentication widgets

`portalName` شناسه route و persistence است، نه نام نمایشی. مقدار آن به‌صورت
lowercase slug مانند `metabank` ذخیره می‌شود و فقط حروف لاتین، عدد و خط تیره
می‌پذیرد. `supportedLanguages` فقط `fa` و `en` است؛ channelها مستقل‌اند و از
مقادیر `web`، `pwa`، `android`، `ios` و سایر channelهای قرارداد انتخاب می‌شوند.

`web` برای تجربهٔ browser با viewport عادی/desktop است. `pwa` برای تجربهٔ
mobile-first است: اگر پورتال فقط `pwa` داشته باشد، باز شدن آن از browser نیز
مجاز است و درخواست‌های بعدی با channel مؤثر `pwa` ارسال می‌شوند، اما viewport
بزرگ‌تر از ۱۰۲۴ CSS pixel پیش از بارگذاری dashboard به صفحهٔ `403` هدایت می‌شود.
این سیاست اندازهٔ خود صفحه را تغییر نمی‌دهد. همین سقف برای channelهای `android`
و `ios` اعمال می‌شود. اگر `web` و `pwa` هر دو انتخاب شوند، browser عادی `web`
باقی می‌ماند و محدودیت viewport ندارد. `android` و `ios` همچنان فقط از
gateway/host مورد اعتماد خود دریافت می‌شوند و browser نمی‌تواند آن‌ها را جعل کند.

Control Portal فقط یک widget release با `kind: authentication` را به هر پورتال
assign می‌کند. داشتن `authWidgetId` یعنی آن پورتال flow ورود دارد؛ نبودنش یعنی
پورتال public است و shell نباید جلوی ورود را بگیرد. Login/OTP/register/reset و
assetهای تصویری داخل repository همان remote widget قرار دارند، نه در Control
Portal و نه در MinIO جداگانه.

## اجرای محلی و تست

```bash
pnpm exec nx serve metabase-control-portal
pnpm exec nx test metabase-control-portal
pnpm exec nx lint metabase-control-portal
pnpm exec nx build metabase-control-portal
```

Postman:

- [`metabase-control-internal-auth.postman_collection.json`](../auth/metabase-control-internal-auth.postman_collection.json)
- [`metabase-control-internal-auth.postman_environment.json`](../auth/metabase-control-internal-auth.postman_environment.json)

تنظیم کامل production در
[`docs/operations`](../operations/README.md) مستند شده است.
