# Build size report

اندازه‌ها در تاریخ 2026-10-24 از شاخه `dev` با `--skip-nx-cache` اندازه‌گیری
شده‌اند. `stats.json` جزو artifact محاسبه نشده است. اعداد گزارش قبلی
(2026-08-13) برای مقایسه در پرانتز آمده‌اند.

## بیلد production با طراحی Lit بن سه

در بیلد ۲۰۲۶-۱۲-۰۷، اندازهٔ اولیهٔ پورتال ۴۳۹٫۲ کیلوبایت و پنل مدیریت ۴۷۷٫۰۵ کیلوبایت بود. مرورگر اجزای ویجت را از `bon3-angular@3.0.0` می‌گیرد. جدول‌های زیر مربوط به اندازه‌گیری اکتبرند.

## Initial browser bundle

فقط JS/CSS لازم برای بارگذاری اولیه Angular؛ lazy chunkها و assetها جدا هستند.
حجم دانلود تخمین Angular CLI از حجم فشرده است.

| Environment |   `portal-shell` (خام / دانلود) | `bon3-control-portal` (خام / دانلود) |
| ----------- | ------------------------------: | -----------------------------------: |
| Development |      1.70 MB (1,563.3 KiB قبلی) |           1.74 MB (1,574.6 KiB قبلی) |
| Stage       | 419.8 kB / 115.1 kB (384.6 KiB) |      480.0 kB / 122.3 kB (417.5 KiB) |
| Production  | 419.4 kB / 115.1 kB (383.8 KiB) |      479.8 kB / 122.2 kB (416.6 KiB) |

بودجه‌های Angular در Stage و Production enforce می‌شوند:

- `portal-shell`: initial warning در 450 kB و error در 500 kB؛ فاصله تا هشدار
  حدود 30 kB است.
- `bon3-control-portal`: initial warning در 500 kB و error در 1 MB؛ فاصله
  تا هشدار حدود 20 kB است.

## Complete artifacts

`Full artifact` شامل source map است. `Deploy payload` source map را حذف می‌کند؛
source mapهای Stage باید در error tracker خصوصی upload شوند و توسط web server
عمومی منتشر نشوند.

| Environment | Project               | Full artifact | Deploy payload |
| ----------- | --------------------- | ------------: | -------------: |
| Development | `portal-shell`        |    10,668 KiB |      5,576 KiB |
| Development | `bon3-control-portal` |    12,314 KiB |      7,198 KiB |
| Development | `bon3-control`        |     1,059 KiB |        630 KiB |
| Stage       | `portal-shell`        |     8,251 KiB |      3,801 KiB |
| Stage       | `bon3-control-portal` |     9,266 KiB |      4,917 KiB |
| Stage       | `bon3-control`        |     1,612 KiB |        630 KiB |
| Production  | `portal-shell`        |     3,799 KiB |      3,799 KiB |
| Production  | `bon3-control-portal` |     4,915 KiB |      4,915 KiB |
| Production  | `bon3-control`        |       617 KiB |        617 KiB |

رشد artifactها نسبت به 2026-08-13 از کد اولیه نیست؛ هر دو اپ runtime مشترک
ویجت (`widget-runtime`، حدود 2.3 MB در اندازه‌گیری پیش از مهاجرت رابط کاربری) را همراه دارند
و Control Portal علاوه بر آن `redoc` (حدود 1.1 MB برای مستندات API) و
`lottie-web` (حدود 237 KiB برای پیش‌نمایش آیکن) را سرو می‌کند. همه این فایل‌ها
فقط هنگام نیاز دانلود می‌شوند و service worker آن‌ها را از پیش دانلود نمی‌کند.

NestJS توسط target `@nx/js:tsc` به مجموعه فایل‌های CommonJS کامپایل می‌شود، نه
یک bundle؛ بنابراین اندازه آن artifact کامپایل‌شده است.

## Portal Shell در زمان اجرا

| بخش                                                           |         خام |   دانلود | زمان بارگذاری                                      |
| ------------------------------------------------------------- | ----------: | -------: | -------------------------------------------------- |
| Initial bundle                                                |    419.4 kB | 115.1 kB | بارگذاری اولیه                                     |
| Runtime مشترک ویجت (`bon3-angular-2.0.0` و importهای ثابت آن) |      763 kB |   233 kB | `modulepreload` با اولویت پایین؛ پیش از اولین ویجت |
| `lottie-web`                                                  |      169 kB |  41.7 kB | فقط وقتی آیکن Lottie نمایش داده شود                |
| `@elastic/apm-rum`                                            | حدود 68 KiB |        — | lazy                                               |
| ZXing (`qr-scanner`)                                          |      470 kB |   121 kB | فقط برای اسکنر QR                                  |

- Shell و runtime ویجت هر کدام نسخه جدای Angular دارند، پس Angular در اولین
  بازدید دو بار دانلود می‌شود. استفاده Shell از Angular داخل runtime بزرگ‌ترین
  فرصت کاهش حجم است و یک تغییر معماری جداست.
- service worker فقط گروه `app-shell` (حدود 176 KiB) را از پیش دانلود می‌کند؛
  بقیه گروه‌ها `lazy` هستند.
- پوشه `apps/portal-shell/public/widget-runtime/` در `.gitignore` است. فایل‌های
  محلی کهنه در آن (runtime نسخه 1.0.0 یا `rive*.wasm`) به build محلی کپی
  می‌شوند و باید حذف شوند؛ این اعداد بدون آن‌ها هستند. rive وابستگی پروژه نیست.
