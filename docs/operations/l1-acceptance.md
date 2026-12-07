# پذیرش محلی L1 بن سه

در ۷ دسامبر ۲۰۲۶، آزمون‌ها روی داده‌های ساختگی و سرویس‌های محلی اجرا شدند.
جدول زیر نسخه و دامنهٔ هر نتیجه را مشخص می‌کند.

| بخش                          | بررسی و نتیجه                                                                                                                                                                                                                                               |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| فضای کاری                    | روی Node 22.23.4، هر ۱۸ هدف lint، هر ۱۲ هدف build و هر ۱۶ هدف test با کش Nx خاموش گذشتند. در اجرای سراسری ۱٬۲۱۵ تست گذشت. سپس در `3c263f0` سه تست قالب نصب به بک‌اند اضافه شد و هر ۵۹۱ تست بک‌اند در ۱۰۶ مجموعه گذشت.                                       |
| مرورگر پورتال                | Chromium دسکتاپ ۱۳، Firefox دسکتاپ ۱۳ و Chromium با نمای Pixel 7 دوازده تست را گذراندند. آزمون چیدمان دسکتاپ طبق تنظیم مجموعه در نمای موبایل اجرا نمی‌شود.                                                                                                  |
| پنل مدیریت (PUB-03 و PUB-06) | ساخت، تغییر، انتشار و حذف صفحه در همان تراکنش ثبت سابقه قرار دارند. در آزمون replica set خطای ثبت سابقه، تغییر صفحه را برگرداند. ویرایش کهنه پاسخ ۴۰۹ گرفت. [قرارداد و آزمون](../apps/page-draft-revisions.md)                                              |
| جست‌وجوی سابقه               | در Chromium 151 فارسی روی نسخهٔ `ebbf70f`، مدیر از فرم ورود وارد شد، یک کاربر ساخت و از منوی سوابق رکورد همان کاربر را با شناسهٔ درخواست پیدا کرد. پاسخ API برای مهمان ۴۰۱ و برای کاربر محدود ۴۰۳ بود. [تصویر پنل](evidence/2026-12-07/audit-search-fa.png) |
| هویت (AUTH-02)               | پذیرش کامل BFF نسخهٔ `3c263f0` در فارسی و انگلیسی با Keycloak 26.8.2، TLS و تحویل OTP به گیرندهٔ آزمایشی گذشت. [شواهد و روش تکرار](portal-auth-acceptance.md)                                                                                               |
| حذف ویجت (REF-03 و PUB-05)   | دو نمونهٔ BFF با MongoDB، Redis و S3 محلی، ادامهٔ حذف بعد از خطا و حفظ فایل طبق سیاست نگهداری را تأیید کردند. [گزارش پذیرش](reference-consistency-acceptance.md)                                                                                            |
| ظرفیت و خطا                  | در هر دو اجرای ۵۰۰ درخواستی سفر خواندن پورتال، تمام درخواست‌ها موفق بودند. ثبت خطا پورتال را پس از تطبیق دامنه و کانال از زمینهٔ همان درخواست می‌گیرد. [اندازه‌گیری](portal-capacity-baseline.md) · [پایش خطا](portal-error-monitoring.md)                  |

## نسخهٔ Android

نسخهٔ `2.0.0 (1)` با شناسهٔ `com.bon3.portal` روی شبیه‌ساز محلی نصب شد. در Android 15،
اپ هم در شروع سرد و هم حین استفاده، بعد از قطع سرویس پیام بومی نشان داد و پس از لمس
«تلاش دوباره» داشبورد فارسی را باز کرد. برای اتصال HTTPS محلی، نسخهٔ QA به گواهی
آزمایش در آدرس loopback اعتماد داشت. [آزمون و ماتریس دستگاه](native-mobile-recovery.md) · [تصویر پس از بازیابی](evidence/2026-12-07/android15-retry.png)

روی همان AVD با Android 11، نسخهٔ کارخانه‌ای WebView 83 پس از اعتماد به گواهی آزمایش پیام `B3-BOOT` داد. پس از نصب معمول WebView 124 از تصویر رسمی AOSP، همان APK داشبورد فارسی را در ۴٫۴ ثانیه باز کرد. [WebView 83](evidence/2026-12-07/android11-webview83.png) · [WebView 124](evidence/2026-12-07/android11-webview124.png)

همان APK دیباگ با سیاست اعتماد اصلی روی Android 11 و Android 15 برای هر کدام ۱۱ آزمون instrumentation را با موفقیت گذراند. پس از آزمون‌ها هر دو شبیه‌ساز با نسخهٔ QA داشبورد را نمایش دادند.

در ساخت جداگانه با سورس Android کامیت `f43f987`، Gradle هر دو بستهٔ release را
با کلید آزمایشی موقت امضا کرد. هویت و امضای APK با `apksigner` و امضای AAB با
`jarsigner` و `keytool` تأیید شد. در هر دو فایل، حالت توسعه و WebView debugging
خاموش و نشانی روی HTTPS محلی بود. [فرمان ساخت و بررسی](android-release.md)

| فایل | SHA-256                                                            |
| ---- | ------------------------------------------------------------------ |
| APK  | `6d047329c6d2f846c1459dda0c37b620b0dae150bab1d157c5ad23df7dcb0fd0` |
| AAB  | `37fac32562d4256e32cbdd2ea5033c12e5f2925601992b862939f4e17454a7a9` |

در آزمون تکمیلی، نسخهٔ همکار `com.bon3.partner` با داشبورد اختصاصی روی Android 11 و 15
باز شد. دو APK انتشار با کلیدهای موقت و شناسه‌های مستقل کنار هم روی Android 15 نصب شدند.
سه خطای سند و قطع شبکه در اجرای سرد و حین دریافت پاسخ روی شبیه‌ساز بررسی شدند.
[ماتریس Android](native-mobile-recovery.md) · [شواهد پورتال همکار](partner-android-acceptance.md)

روی سورس `ac65c40`، نسخهٔ اصلی روی Android 11 و نسخهٔ همکار روی Android 15
هر کدام هر ۱۴ آزمون دستگاه را بدون حذف یا رد گذراندند. در APKهای انتشار، هر دو
اپ پس از روشن و خاموش‌کردن USB debugging به‌درستی به صفحهٔ مربوط برگشتند.
خطای گواهی و قطع شبکه با رابط فارسی همکار و انگلیسی نسخهٔ اصلی ثبت شد.
[آزمون بسته‌های امضاشده](native-mobile-recovery.md)

خط امضای Android برای هر دو پورتال در GitLab تعریف شد. بدنهٔ job روی همین میزبان
APK و AAB ساخت و اثرانگشت گواهی و امضای هر دو را بررسی کرد. برای اجرای عملیاتی،
مالک انتشار باید پروژهٔ GitLab متصل به کامیت منبع، runner محافظت‌شده و کلید و
اثرانگشت ثبت‌شدهٔ هر پورتال را فراهم کند. [شرایط و شواهد خط امضا](android-release.md)

در `2273dcd`، هنگام اجرای سرد و پیش از دریافت پاسخ، نمای بومیِ قابل خواندن برای
صفحه‌خوان دیده شد. هر ۱۵ آزمون دستگاه برای نسخهٔ اصلی روی Android 11 و برای همکار
روی Android 15 گذشتند. در نسخهٔ امضاشده نیز قبل از تکمیل TLS، متن فارسی و انگلیسی
نمایش داده شد. سرور آزمایش پیش از TLS اتصال را ده ثانیه معطل کرد. سپس هر دو اپ گواهی نامعتبر را رد کردند و در تصویر ثانیهٔ ۱۴ کد `B3-TLS` دیده شد. [تصاویر و آزمون‌های شروع سرد](native-mobile-recovery.md)

نصب APKهای تولیدشده از AAB و تمرین بازگرداندن رفتار نسخهٔ پایدار با کد نسخهٔ
بالاتر برای هر دو پورتال روی Android 15 انجام شد.
[مسیر بازیابی و شواهد ارتقا](android-release-recovery.md)

## ورودی‌های لازم برای تصمیم انتشار

| مسئول               | مدرک مورد نیاز                                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| تیم دیتابیس         | اجرای فهرست ایندکس‌ها روی کپی دادهٔ مقصد، بررسی TTL و uniqueها و ثبت خروجی بدون اختلاف `diffIndexes`. [ایندکس‌ها](mongodb-indexes.md)                      |
| محصول و عملیات      | تأیید ترکیب بار و هدف عددی کارایی برای ظرفیت واقعی. [شرایط اندازه‌گیری](portal-capacity-baseline.md)                                                       |
| عملیات پایش         | رهگیری دو خطای کنترل‌شده تا داشبورد موجود، ذخیرهٔ فیلتر پورتال و بررسی رویدادهای قدیمی بدون پورتال. [فیلترهای مورد انتظار](portal-error-monitoring.md)     |
| شبکه و QA موبایل    | بررسی fullchain دامنهٔ مقصد روی مسیرهای اینترنت مستقیم و Hotspot، بازآزمون روی Samsung SM-A307FN با Android 11 و تکمیل ماتریس دستگاه‌های انتشار.           |
| امنیت و مالک انتشار | تأیید سیاست اعتماد به کانال بومی، کلیدهای امضای انتشار و پذیرش بسته‌ها روی دستگاه‌های مقصد. ساخت و آزمون iOS به درخواست مالک پروژه به نوبت دیگری موکول شد. |

طبق تصمیم ثبت‌شده در [نقشهٔ راه](../roadmap.md)، تا زمان ایجاد stage، پذیرش فنی پشتهٔ
محلی مبنای نسخهٔ اول است. پس از در دسترس بودن stage، پذیرش روی آن محیط نیز شرط انتشار است.

## کامیت‌های این بازبینی

| کامیت     | تغییر                                                                 |
| --------- | --------------------------------------------------------------------- |
| `e930e93` | fix(backend): attribute portal errors after domain and channel checks |
| `bde8505` | test(tooling): measure the local portal read journey                  |
| `fa93d60` | feat(admin): record and search internal user management actions       |
| `7c9ab18` | fix(mobile): propagate native build failures to the caller            |
| `90bb80c` | docs(backend): record two-instance widget deletion acceptance         |
| `c3a5d25` | fix(control): prevent stale edits from overwriting page drafts        |
| `a032038` | feat(control): search administrative history from the dashboard       |
| `137fd47` | test(backend): verify portal sessions against local Keycloak          |
| `ebbf70f` | feat(backend): record page changes in the authoring transaction       |
| `7eeb8dd` | test(portal): load Lit modules in dashboard and transfer suites       |
| `3c263f0` | fix(backend): align fresh installs with Bon3 runtime settings         |
| `8994ce9` | docs(tooling): record the local L1 acceptance results                 |
| `e7754f0` | fix(mobile): recover Android portal startup and document errors       |
| `8de14df` | feat(mobile): add signed Android release builds                       |
| `f43f987` | fix(mobile): honor Android connectivity callback state                |
| `898a586` | test(mobile): wait for WebView navigation history on Android          |
| `62670c9` | docs(mobile): record Android emulator and release acceptance          |
| `2b45410` | ci(mobile): add protected Android signing jobs                        |
| `aaed1bf` | fix(mobile): preserve document errors until Android retries           |
| `ac65c40` | fix(mobile): recreate the Android activity when USB policy changes    |
| `2273dcd` | fix(mobile): show native loading status until the portal is ready     |
| `6b8b294` | docs(mobile): record Android cold startup and retry acceptance        |
