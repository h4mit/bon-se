# Production handbook

این سند مرجع تحویل `bon3-workspace` به تیم عملیات، امنیت و SRE است. قرارداد
محصولی احراز هویت در `docs/auth/authentication-authorization.md` و قرارداد
ذخیره‌سازی در `docs/metadoc/README.md` قرار دارد. این سند روی deployment، مرزهای
اعتماد، پایداری، پایش، backup و rollback تمرکز می‌کند.

نقشه کامل مستندات در [`../README.md`](../README.md)، معماری canonical در
[`../architecture/README.md`](../architecture/README.md) و مواردی که هنوز برای
نسخه‌های بعدی باقی مانده‌اند در [`../roadmap.md`](../roadmap.md) نگهداری می‌شوند.

## 1. محدوده سامانه

سه application اصلی داریم:

| جزء                   | تکنولوژی                     | مسئولیت                                                                                     |
| --------------------- | ---------------------------- | ------------------------------------------------------------------------------------------- |
| `bon3-control`        | NestJS 11 / Node.js 24       | BFF، احراز هویت، authorization، پورتال‌ها، schema صفحه، release ویجت، proxy و observability |
| `bon3-control-portal` | Angular 22                   | پنل ادمین و صفحه‌ساز؛ فقط با `bon3-control` حرف می‌زند                                      |
| `portal-shell`        | Angular 22 / PWA / Capacitor | runtime پورتال‌های مشتری؛ فقط با `bon3-control` حرف می‌زند                                  |

dependencyهای stateful و بیرونی:

| dependency | کاربرد                                                          | مالک داده/credential                         |
| ---------- | --------------------------------------------------------------- | -------------------------------------------- |
| MongoDB    | catalog پورتال، صفحات، releaseها، کاربران و session metadata    | تیم دیتابیس                                  |
| Redis      | cache و distributed rate limit                                  | تیم عملیات                                   |
| Metapod    | login/OTP/register/reset، token و `/me`                         | تیم Metapod                                  |
| Metadoc    | object storage facade                                           | تیم Metadoc؛ credentialهای MinIO/S3 فقط آنجا |
| APISIX     | TLS، routing، trusted headers، external rate limit و policy لبه | تیم عملیات/API gateway                       |

`bon3-control` مستقیماً به Keycloak، PostgreSQL، MinIO، Kafka یا Elastic
وصل نمی‌شود.

## 2. چرا این تکنولوژی‌ها انتخاب شده‌اند

### Nx

- graph و boundary بین Angular، NestJS، contract و runtime را enforce می‌کند.
- build/test/lint affected را قابل cache و تکرارپذیر می‌کند.
- قرارداد widgetها را مستقل از applicationها نگه می‌دارد.

هزینه آن پیچیدگی plugin/cache است؛ در CI از `NX_DAEMON=false` و
`NX_ISOLATE_PLUGINS=false` استفاده می‌کنیم تا اجرای ephemeral قابل پیش‌بینی باشد.

### Angular 22

- standalone، zoneless و signal-first است؛ هزینه zone و NgModule legacy ندارد.
- یک codebase برای web/PWA و shell داخل Capacitor فراهم می‌کند.
- localization رسمی `@angular/localize` برای `fa/en` دارد.

SSR برای portal-shell عمداً حذف شده است: محصول runtime/config/widget کاملاً
client-driven است و libraryهای UI/web-component به DOM متکی هستند. CSR از خطاهای
`window/document is not defined` و route extraction ناپایدار جلوگیری می‌کند.

hostهای Capacitor در Android با Kotlin و در iOS با SwiftUI وضعیت شبکه را در
لایه native پایش می‌کنند.
وقتی اتصال اینترنت در دسترس نیست، Android به‌جای WebView و iOS به‌صورت یک لایه
opaque روی WebView، صفحه محلی فارسی و راست‌به‌چپ و بدون اسکرول، مستقل از زبان دستگاه و با
نام فارسی برنامه متناسب با تنظیمات بیلد («بن سه» یا «شریک بن سه») نمایش می‌دهند. پس از
برگشت اتصال، همان `server.url` معتبر تنظیم‌شده برای پورتال دوباره بارگذاری
می‌شود. این fallback هیچ وابستگی‌ای به Angular، widget یا asset شبکه‌ای ندارد و
خطای TLS را bypass نمی‌کند. در iOS، وضعیت `.satisfied` فقط وجود مسیر شبکه است؛
در شروع، تغییر مسیر شبکه، بازگشت برنامه به foreground و تلاش دوباره، درخواست بدون
cookie و cache با timeout هشت ثانیه به `/api/healthz` روی همان `server.url` ارسال
می‌شود. فقط پاسخ ۲۰۰ با envelope معتبر `success: true` و `data.status: ok` لایه
آفلاین را می‌بندد؛ redirect، captive portal، خطای TLS و BFF unavailable آفلاین
می‌مانند. بررسی قبلی لغو می‌شود و پاسخ منقضی‌شده نمی‌تواند وضعیت جدید را تغییر
دهد. polling انجام نمی‌شود؛ اگر BFF بدون تغییر مسیر شبکه برگردد، کاربر دکمه تلاش
دوباره را می‌زند. پیام‌های بیومتریک از زبان انتخابی پورتال و مجوز Face ID از
منابع بومی `fa/en` می‌آیند.

تنظیم build-time اختیاری `APP_DEVELOPMENT_MODE` فقط مقادیر دقیق `true` و
`false` را می‌پذیرد؛ نبودن آن برابر `false` و سیاست امن است. هنگام sync موبایل،
این مقدار در `plugins.NativeSecurity.developmentMode` و تنظیم WebView debugging
هر دو پلتفرم در Capacitor قرار می‌گیرد. برای توسعه:

```bash
APP_DEVELOPMENT_MODE=true pnpm exec nx run portal-shell:sync-mobile
```

برای بیلد انتشار متغیر را حذف کنید یا `false` بگذارید و مجدداً sync/build کنید؛
تغییر آن پس از نصب، بدون ساخت مجدد اثری ندارد. این مقدار secret نیست و باید در
تنظیمات job ساخت operations تعریف شود؛ نیازی به متغیر backend یا Compose ندارد.
فایل‌های env و env.example در این تغییر دست‌نخورده‌اند.

در Android خارج از حالت توسعه، روشن بودن `Settings.Global.ADB_ENABLED` پیش از
ساخت bridge بررسی می‌شود؛ WebView در شروع مسدود ساخته نمی‌شود. صفحهٔ بومی با
همان قالب خطای اینترنت، متن فارسی و راهنمای خاموش‌کردن USB debugging
نمایش داده می‌شود و بر خطای اینترنت اولویت دارد. تغییر تنظیم با ContentObserver،
بازگشت به برنامه و دکمهٔ تلاش دوباره بررسی می‌شود. در مسدودشدن حین اجرا WebView
مخفی و pause و بارگذاری جاری متوقف می‌شود؛ این کنترل رابط محلی جای authorization
یا attestation سمت سرور را نمی‌گیرد. این بررسی به مقداری که سیستم‌عامل برای ADB
گزارش می‌کند متکی است و تضمین ضد دست‌کاری یا تشخیص همهٔ روش‌های debugger نیست.

در iOS معادل Android برای تنظیم USB debugging در دسترس برنامه نیست. خارج از
حالت توسعه اتصال debugger با `sysctl` و پرچم `P_TRACED` بررسی می‌شود؛ خطای بررسی
نیز fail-closed است. صفحهٔ SwiftUI از قالب خطای اینترنت استفاده می‌کند ولی پیام
قطع اتصال دیباگ را نشان می‌دهد و جای بخش راهنما خالی می‌ماند. بررسی در شروع، بازگشت به foreground،
تلاش دوباره و هر ثانیه فقط در foreground انجام می‌شود تا اتصال دیرهنگام نیز
شناسایی شود؛ این timer هیچ درخواست شبکه یا session ایجاد نمی‌کند. خطای debugger
بر health check اولویت دارد و پاسخ قدیمی شبکه نمی‌تواند آن را ببندد. WebView
مخفی و بارگذاری جاری متوقف می‌شود؛ پس از قطع debugger، health check معتبر برای
بازگشت لازم است. Web Inspector فقط در حالت توسعه فعال است و host در iOS 16.4
به بالا `isInspectable` را نیز صریح تنظیم می‌کند.

تشخیص debugger معادل تشخیص روشن‌بودن Developer Mode نیست و روی دستگاه دست‌کاری‌شده
تضمین امنیت ندارد. روش `kinfo_proc/P_TRACED` در سند آرشیوی Apple QA1361 به debug
build محدود توصیه شده است؛ سازگاری release با SDK و سیاست App Store باید پیش از
انتشار بررسی و روی دستگاه واقعی تأیید شود. هیچ `ptrace` یا API خصوصی برای قطع
اجباری debugger استفاده نشده است.

در Android، دکمه یا ژست Back فقط وقتی WebView نمایش داده می‌شود و تاریخچهٔ قبلی
دارد، به همان تاریخچه برمی‌گردد؛ روی صفحه‌های احراز هویت و وقتی مقصد قبلی یکی از
این صفحه‌هاست، Back با `finishAndRemoveTask()` از برنامه خارج می‌شود و task را از
فهرست برنامه‌های اخیر حذف می‌کند. این مسیرها زیر `/:portalName/:lang` شامل
`intro`، `login`، `register`، `otp`، `forgot-password` و `session-unavailable` هستند؛
پارامترهای query و اسلش پایانی هم لحاظ می‌شوند.
در شروع برنامه و بدون تاریخچه (از جمله وقتی bridge به‌دلیل دیباگ ساخته نشده)،
Back نیز از برنامه خارج می‌شود. هنگام نمایش صفحهٔ بومی خطای شبکه/دیباگ با
تاریخچهٔ عادی، Back به WebView مخفی برنمی‌گردد. مدیریت Back
با callback وابسته به lifecycle انجام می‌شود. پذیرش بومی شامل Back از مسیر دوم،
Back در صفحهٔ اول، ژست Back و جلوگیری از برگشت پشت صفحهٔ بومی خطاست؛ تست
`NativeBackNavigationTest` حالت بدون تاریخچه، تاریخچهٔ محلی WebView و خروج با Back روی مسیرهای احراز هویت یا وقتی مقصد قبلی احراز هویت است را پوشش می‌دهد.
تست تاریخچه هنگام روشن‌بودن ADB به بیلد `APP_DEVELOPMENT_MODE=true` نیاز دارد.

نسخه‌های موبایل در جدول `versions` در `capacitor.config.ts` تنظیم می‌شوند؛
هر پورتال (`bon3` و `bon3-partner`) برای `android` و `ios` دو مقدار مستقل
`versionName` و `versionCode` دارد.
`versionName` باید به صورت `major.minor` یا `major.minor.patch` و `versionCode`
عدد صحیح مثبت تا `2100000000` باشد؛ شمارهٔ هر انتشار جدید را افزایش دهید.
اسکریپت‌های sync/build اندروید این مقادیر را به Gradle و اسکریپت‌های iOS به
`MARKETING_VERSION` و `CURRENT_PROJECT_VERSION` منتقل می‌کنند. اجرای مستقیم
`cap sync` کافی نیست؛ از targetهای workspace استفاده کنید، برای مثال:

```bash
APP_PORTAL=bon3 APP_SERVER_URL=https://portal.example.com pnpm exec nx run portal-shell:sync-android
APP_PORTAL=bon3-partner APP_SERVER_URL=https://partner.example.com pnpm exec nx run portal-shell:sync-ios
```

sync تک‌پلتفرم فقط فایل‌های همان پلتفرم را به‌روزرسانی می‌کند. پس از تغییر
نسخه، sync را پیش از build با `--skip-sync` اجرا کنید.

تست تنظیمات: `pnpm exec nx run portal-shell:test-mobile-config`.
تست بومی `NativeDebuggingGuardTest` روی دستگاه/شبیه‌ساز Android با ADB روشن، هم
نبودن bridge و هم نمایش خطای بومی را بررسی می‌کند؛ یک بار با حالت توسعه خاموش و
یک بار با `true` و sync/build مجدد اجرا شود. پذیرش دستی همچنین شامل روشن‌کردن
ADB حین اجرای برنامه، خاموش‌کردن آن و بازیابی، اولویت خطای USB در حالت آفلاین،
بازگشت از background و متن/دسترسی‌پذیری فارسی حتی با زبان انگلیسی دستگاه است. در iOS inspectability
را با Safari در هر دو حالت روی دستگاه بررسی کنید؛ اتصال LLDB در شروع و حین اجرا،
قطع آن، اولویت خطا نسبت به آفلاین و بازیابی پس از health معتبر نیز بررسی شوند.

برای پذیرش native، هر دو بیلد Bon3 و Bon3 Partner را با زبان‌های فارسی و انگلیسی
دستگاه بررسی کنید؛ صفحه‌های بومی خطای اینترنت و debugger در هر دو حالت باید فارسی و
راست‌به‌چپ باشند: airplane mode، Wi-Fi بدون اینترنت/captive portal، قطع دسترسی BFF،
TLS نامعتبر، بازیابی با تلاش دوباره و بازگشت از background. در iOS فقط health
معتبر باید WebView را برگرداند و یک بار reload کند؛ نام badge باید نام همان
بیلد باشد. ورود بیومتریک همچنان OTP را لازم دارد. کامپایل unsigned جای تست روی
دستگاه برای Face ID/Keystore و lifecycle را نمی‌گیرد.

### ذخیره امن state ویجت در native

باینری Android و iOS پلاگین `WidgetSecureStorage` را پیش از اجرای Portal Shell
ثبت می‌کند. rollout باید ابتدا باینری host را منتشر کند و بعد widget وابسته به
`device.storage.*` را فعال کند؛ اپ قدیمی intent را بدون نتیجه می‌گذارد و widget
باید آن را unsupported بداند. این مسیر backend، Metadoc و متغیر محیطی جدیدی
ندارد. قرارداد، policy و سناریوهای پذیرش در
[`widget-secure-storage.md`](../architecture/widget-secure-storage.md) هستند.

Android release باید AES-GCM/Keystore را روی API 24+ و kill/restart واقعی تست
کند. iOS باید Keychain، logout/account switch و رفتار reinstall را روی دستگاه
واقعی بررسی کند. تست CI وب جای Keychain/Keystore و lifecycle دستگاه را نمی‌گیرد.
rollback با بازگرداندن widget قبلی انجام می‌شود؛ plugin بومی inert می‌ماند.

### ذخیره و اشتراک رسید در native

پلاگین `TeyfReceipt` در Android و iOS پیش از بارگذاری پورتال ثبت می‌شود.
Teyf تصویر PNG را تولید می‌کند و `saveImage`، `shareImage` یا `shareText` را
صدا می‌زند؛ ویجت نیازی به پیاده‌سازی دانلود یا import کردن Capacitor ندارد.
این مسیر به انتشار Teyf دارای native receipt bridge و به‌روزرسانی هم‌نسخهٔ
`@teyf/design-system` و `@teyf/angular` در shared widget runtime نیاز دارد؛
نسخهٔ فعلی نصب‌شدهٔ `1.5.6` هنوز این فراخوانی را انجام نمی‌دهد. ابتدا باینری
native دارای پلاگین را توزیع کنید، سپس Teyf جدید را در runtime منتشر کنید.
نسخهٔ جدید Teyf در اپ قدیمیِ فاقد پلاگین خطای روشن می‌دهد؛ ترتیب rollout مهم است.

Android 10+ تصویر را با MediaStore در `Pictures/Receipts` ذخیره می‌کند؛
Android 7–9 از انتخابگر فایل سیستم و بدون مجوز گستردهٔ storage استفاده می‌کند.
iOS با مجوز add-only و `NSPhotoLibraryAddUsageDescription` فارسی/انگلیسی
در Photos می‌نویسد. موفقیت ذخیره فقط بعد از پایان write اعلام می‌شود.
اشتراک Android بازشدن chooser را تأیید می‌کند، نه تحویل به برنامهٔ مقصد؛
iOS لغو برگه را با `CANCELED` گزارش می‌دهد. UIKit فقط برای نمایش برگهٔ اشتراک
خود سیستم در مرز Capacitor استفاده می‌شود و UI اختصاصی برنامه اضافه نشده است.

payload تصویر raw base64 است، با سقف 5 MiB PNG و 32 میلیون پیکسل؛ مسیر فایل
یا URL ورودی پذیرفته نمی‌شود. فایل‌های اشتراک در cache خصوصی ایجاد می‌شوند؛
Android فایل‌های قدیمی‌تر از یک روز را در اشتراک بعدی پاک می‌کند و iOS بعد از
بستن activity فایل را حذف می‌کند. backend، Metadoc و tokenهای نشست در این مسیر
دخیل نیستند. rollback سمت وب شامل بازگرداندن نسخهٔ قبلی Teyf است؛ پلاگین باینری
می‌تواند باقی بماند.

پذیرش روی دستگاه: ذخیره و مشاهدهٔ PNG، اشتراک تصویر و متن با برنامهٔ مقصد،
رد مجوز Photos، لغو picker/share، ضربهٔ تکراری و رسید فارسی/انگلیسی در هر دو
بیلد پورتال. browser/PWA هم باید همچنان با Web Share یا دانلود کار کند.

### NestJS 11

- transport، validation، guard و DI را یک‌دست می‌کند.
- controllerها transport-only و service/repositoryها محل use case و persistence
  هستند.
- global `ValidationPipe` با whitelist و forbidNonWhitelisted ورودی‌ها را
  fail-closed نگه می‌دارد.

### MongoDB

Stage و Production برای consistency تراکنشی PUB-05 به replica set نیاز دارند و
`MONGODB_REPLICA_SET` در این دو محیط الزامی است. نبود آن startup را fail-closed
می‌کند. ایندکس unique کالکشن `reference_coordination` باید پیش از rollout مطابق
[فهرست ایندکس‌ها](mongodb-indexes.md) توسط تیم دیتابیس ساخته شود.
Compose توسعه نیز MongoDB را به صورت replica set تک‌عضوی `rs0` اجرا می‌کند تا
عملیات مدیریتی تراکنشی روی میزبان کار کنند. برای backend محلی، مقدار
`MONGODB_HOSTS=127.0.0.1:27017` و `MONGODB_REPLICA_SET=rs0` را در تنظیمات محلی
قرار دهید. تغییر این تنظیم روی volume قدیمی standalone نیاز به راه‌اندازی مجدد
container دارد؛ داده‌های volume را حذف نکنید.

schema صفحه و layout پورتال nested و versioned است و تغییر ساختار آن نسبت به
مدل relational سریع‌تر تکامل می‌یابد. MongoDB برای این catalog/document model
مناسب است؛ اما پول، ledger یا transaction بانکی در این دیتابیس نگهداری نمی‌شود.
Mongoose schema را در application enforce می‌کند و MongoDB مانند SQL جدول
schemaدار ایجاد نمی‌کند؛ collectionها پس از نخستین write دیده می‌شوند. نام‌های
فعلی collection از نام مدل Mongoose مشتق می‌شوند (برای نمونه
`portalentities`) و database پیش‌فرض development برابر `bon3_control` است.
در production `autoIndex=false` است و indexها باید با release/migration مدیریت
شوند.

### Redis

cache و rate limit باید بین replicaها مشترک باشد. client رسمی `redis` connection
pool/reconnect دارد و invalidation با `SCAN` انجام می‌شود؛ `KEYS` در production
ممنوع است چون event loop Redis را block می‌کند.

### Remote widgets

هر تیم widget را در repository خودش build می‌کند. نقطه اتصال فقط custom-element
و contract نسخه‌دار است. artifactهای production از Metadoc/CDN می‌آیند و local
`uploads/widgets` فقط ابزار development است.

## 3. جریان درخواست و مرز اعتماد

```text
Browser / PWA / Native WebView
          |
          | HTTPS
          v
        APISIX
          |
          | trusted channel headers + request id
          v
   bon3-control
      |          |
      |          +--> Metadoc --> object storage
      +--> Metapod --> identity provider
      +--> MongoDB / Redis
```

APISIX باید headerهای زیر را از درخواست عمومی حذف و خودش مقداردهی کند:

- `X-Bon3-Channel`
- `X-Bon3-Gateway-Secret`
- `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host`

backend در production فقط نام عمومی `X-Bon3-Channel` را می‌خواند. نام legacy
`X-Bon3-Dev-Channel` صرفاً در development قابل استفاده است و مرز امنیتی نیست.
`web` و `pwa` کانال‌های browser هستند؛ Portal Shell آن‌ها را بر اساس runtime و
viewport اعلام می‌کند و backend همچنان domain پورتال را کنترل می‌کند. `pwa`
در این معماری native channel نیست و همان mobile-web تا حداکثر اندازه tablet
است. کانال‌های native/privileged مانند `android`, `ios`, `kiosk`, `agent` و
`widget` فقط وقتی پذیرفته می‌شوند که APISIX علاوه بر channel، secret را از
secret manager تزریق کرده باشد. APISIX باید header secret ورودی client را حذف
کند و اجازه ندهد browser برای کانال native attestation جعل کند.

برای web/PWA، `Origin.hostname` باید داخل `domains` همان portal باشد. در
درخواست‌های same-origin مانند `GET` که browser هدر `Origin` نمی‌فرستد، backend
از hostname همان request استفاده می‌کند؛ بنابراین APISIX باید
`X-Forwarded-Host` ورودی client را حذف و hostname عمومی واقعی را inject کند.
اگر `Origin` وجود داشته باشد، Host جای آن را نمی‌گیرد و Origin ناسازگار همچنان
رد می‌شود. دامنه‌ها فقط hostname هستند، بدون scheme/path/port؛ مثال
`bank.example.com`.

نمونه pseudo configuration APISIX:

```yaml
plugins:
   proxy-rewrite:
      headers:
         set:
            X-Bon3-Channel: web
            X-Bon3-Gateway-Secret: $secret_from_vault
   request-id:
      header_name: X-Request-ID
   limit-req:
      rate: 20
      burst: 40
   cors:
      allow_origins: https://app.example.com
      allow_credential: true
```

هدرهای trusted ورودی client باید قبل از `set` حذف شوند. تعداد
`BON3_TRUST_PROXY_HOPS` باید دقیقاً با topology gateway برابر باشد؛ مقدار
APISIX/Ingress نباید روی پاسخ‌های auth، `Domain` به `Set-Cookie` اضافه کند یا
آن را به parent domain بازنویسی کند؛ cookieهای بن سه همگی host-only هستند.
بیشتر باعث اعتماد به IP جعل‌شده می‌شود.

### هدرهای امنیتی مرورگر (CSP، Clickjacking و CORP)

مالک هدرها دو لایه است و APISIX/Ingress نباید آن‌ها را حذف، تکرار یا با مقدار
ضعیف‌تر (مثل `Cross-Origin-Resource-Policy: cross-origin` یا
`X-Frame-Options: ALLOWALL`) بازنویسی کند:

- **`bon3-control` برای `/api/*`:** helmet در stage/production
  `Cross-Origin-Resource-Policy: same-origin`، `X-Frame-Options: SAMEORIGIN` و
  CSP با `frame-ancestors 'self'` می‌فرستد. همه سطوح مرورگر (دامنهٔ هر پورتال،
  WebView native که `server.url` را باز می‌کند و Control Portal) `/api` را روی
  origin خودشان صدا می‌زنند، پس هیچ پورتالی به منابع API دامنهٔ دیگری وابسته
  نیست. در development مقدار CORP `cross-origin` می‌ماند چون emulator و
  دستگاه LAN API را روی host/port دیگری می‌بینند. هدرهای امنیتی پاسخ
  microserviceهای upstream در proxy عبور داده نمی‌شوند تا جایگزین سیاست BFF
  نشوند. PDFها فقط `frame-ancestors 'self'` می‌گیرند تا نمایشگر PDF مرورگر
  خالی نشود.
- **nginx در imageهای `bon3-portal` و `bon3-control-portal`:** هنگام
  start، اسکریپت `tools/nginx/render-security-headers.sh` روی همهٔ مسیرهای
  static (از جمله `index.html`) CSP، `X-Frame-Options: SAMEORIGIN`،
  `Cross-Origin-Resource-Policy: same-origin`، `nosniff` و `Referrer-Policy`
  را اضافه می‌کند. CSP پیش‌فرض same-origin است: `script-src 'self'` بدون
  inline/eval، `frame-ancestors 'self'`، `object-src 'none'` و
  `base-uri 'self'`. `img-src` علاوه بر same-origin، `https:` را مجاز می‌کند چون آیکن سرویس‌ها و پس‌زمینهٔ صفحه‌ها ممکن است URL خارجی باشند. `style-src` به‌خاطر styleهای Angular و CSS سراسری ویجت‌ها
  `'unsafe-inline'` دارد. `form-action` عمداً محدود نشده تا ارسال فرم به درگاه
  پرداخت بانکی قطع نشود. Control Portal فقط `worker-src blob:` اضافه برای
  جست‌وجوی Redoc دارد.

چون چند پورتال با دامنه‌های متفاوت از یک image سرو می‌شوند، `'self'` برای هر
دامنه جداگانه ارزیابی می‌شود و نیازی به فهرست دامنهٔ پورتال‌ها در CSP نیست.
فقط منابع خارجی واقعی به‌صورت env و comma-separated با فرمت
`scheme://host[:port]` (wildcard زیردامنه مجاز؛ path، keyword و `*` تنها رد
می‌شوند و container start نمی‌شود) اضافه می‌شوند:

| متغیر                      | کاربرد                                                                      |
| -------------------------- | --------------------------------------------------------------------------- |
| `BON3_CSP_WIDGET_ORIGINS`  | CDN خارجی artifact ویجت (script/style/img/font/connect)؛ Metadoc نیاز ندارد |
| `BON3_CSP_CONNECT_ORIGINS` | endpoint خارجی دیگری که مرورگر مستقیماً fetch می‌کند                        |
| `BON3_CSP_FRAME_ORIGINS`   | صفحهٔ خارجی که ویجت داخل iframe نمایش می‌دهد                                |
| `BON3_CSP_FRAME_ANCESTORS` | originی که اجازه دارد پورتال را frame کند؛ پیش‌فرض خالی (فقط همان origin)   |

**پیش‌نمایش صفحه در Control Portal:** پیش‌نمایش روی دامنه واقعی پورتال (اولین
مقدار `domains` پورتال) داخل iframe باز می‌شود و draft را با توکن کوتاه‌عمر
(۱۰ دقیقه، محدود به همان پورتال و صفحه) از
`POST /api/admin/page-layout/portal/:portal/pages/:page/preview-token` مجاز
می‌کند؛ cookie نشست مدیر به دامنه پورتال نمی‌رسد. برای کارکرد آن روی image
پورتال مقدار `BON3_CSP_FRAME_ANCESTORS=https://<دامنه Control Portal>`
تنظیم شود؛ در این حالت `X-Frame-Options` حذف و فقط `frame-ancestors` اعمال
می‌شود. پورتال بدون `domains` پیش‌نمایش production ندارد.

origin سرور RUM از `ELASTIC_RUM_SERVER_URL` (وقتی `ELASTIC_RUM_ENABLED=true`)
خودکار به `connect-src` اضافه می‌شود. build production، critical CSS inlining
Angular (`inlineCritical: false`) را خاموش دارد چون `onload` inline آن با CSP
بلاک و کل stylesheet بی‌اثر می‌شد؛ این تنظیم را برنگردانید.

بررسی پس از deploy:

```bash
curl -sI https://app.example.com/ | grep -iE 'content-security|x-frame|cross-origin-resource'
curl -sI https://app.example.com/api/healthz | grep -iE 'content-security|x-frame|cross-origin-resource'
```

Shell در development روی hostname `localhost`/`127.0.0.1` مستقیماً
`http://<host>:4301/api` را صدا می‌زند. اگر image پرتال را برای smoke محلی روی
`localhost` باز می‌کنید، `BON3_CSP_CONNECT_ORIGINS=http://localhost:4301`
بدهید؛ روی دامنهٔ واقعی درخواست‌ها relative هستند و نیازی نیست.

nginx همچنین `server_tokens off` است، dotfileها (به‌جز `.well-known`) و
`*.map` را 404 می‌دهد و روی `/api` مقدار `X-Forwarded-Host` ورودی client را
با `$host` بازنویسی می‌کند تا دامنهٔ پورتال قابل جعل نباشد.

### اطلاعات کلاینت برای سرویس‌های پشت BFF

`bon3-control` در هر درخواست به Metapod/MetaTi و microserviceهای proxy
این هدرها را می‌فرستد تا rate limit، audit و تشخیص تقلب روی کاربر واقعی انجام
شود، نه روی IP خود BFF:

| هدر                              | مقدار                                                       |
| -------------------------------- | ----------------------------------------------------------- |
| `X-Forwarded-For` و `X-Real-IP`  | IP کاربر (IPv4-mapped به IPv4 تبدیل می‌شود)                 |
| `X-Forwarded-Proto`              | `http` یا `https` که gateway دیده است                       |
| `X-Forwarded-Host`               | دامنهٔ پورتال                                               |
| `Forwarded`                      | همان سه مقدار در قالب RFC 7239 (`for="…";proto=…;host="…"`) |
| `User-Agent`                     | UA مرورگر/اپ، فقط ASCII و حداکثر ۵۱۲ کاراکتر                |
| `X-Request-Id` (و `traceparent`) | مثل قبل برای correlation                                    |

مقادیر بعد از `trust proxy` (`BON3_TRUST_PROXY_HOPS`) محاسبه و validate
می‌شوند. BFF مرز اعتماد سرویس‌های داخلی است؛ به‌جای append به زنجیرهٔ
`X-Forwarded-For` که client می‌تواند جعل کند، فقط یک IP resolveشده می‌فرستد و
هدرهای `X-Forwarded-*` ارسالی مرورگر هرگز عبور داده نمی‌شوند. سرویس‌ها باید
این هدرها را فقط از شبکهٔ `bon3-control` قبول کنند (مثلاً trust یک hop) و
برای rate limit از `X-Real-IP` یا اولین مقدار `X-Forwarded-For` استفاده کنند.
اگر `BON3_TRUST_PROXY_HOPS` با تعداد واقعی proxyها برابر نباشد، IP
اشتباه (IP gateway یا مقدار جعلی) ارسال می‌شود.

### فشرده‌سازی static assetها

- **Portal Shell و Control Portal:** فایل‌های متنی در build image با
  `gzip -9` پیش‌فشرده و با `gzip_static` سرو می‌شوند (مثلاً widget runtime از
  ~1.9MB به ~590KB) و CPU زمان اجرا مصرف نمی‌شود. `/config` پیش‌فشرده
  نمی‌شود چون ممکن است هنگام deploy جایگزین شود.

## 4. احراز هویت و authorization

### Portal کاربران

```text
username/password -> Metapod challenge -> sealed HttpOnly cookie
OTP(5) -> Metapod access/refresh -> encrypted server session
first portal page -> GET /api/auth/portal/me -> permissions + kyc_level
```

token واقعی Metapod هرگز به browser داده نمی‌شود. `challenge_id`، refresh token
و reset token نیز در body درخواست browser نیستند. BFF آن‌ها را در cookie
رمزشده یا MongoDB encrypted نگه می‌دارد.

### Control Portal

- فقط `phone/password` داخلی دارد و Metapod/Keycloak/OTP در این flow
  نقشی ندارند.
- کاربران و role آن‌ها در collection مستقل `control_users` ذخیره می‌شوند.
- Super Admin اولیه با API/UI یک‌بارمصرف داخلی ساخته می‌شود. این API فقط روی
  collection خالی فعال است و هیچ bootstrap credentialای در env ندارد.
- Admin فهرست کاربران را می‌بیند؛ فقط Super Admin ایجاد، تغییر نقش، reset رمز و
  فعال/غیرفعال‌سازی را انجام می‌دهد.
- ورود: `POST /api/auth/control/login` و profile: `GET /api/auth/control/me`.
- `BON3_CONTROL_ALLOWED_IPS` مسیرهای control/admin/docs را به
  شبکه داخلی محدود می‌کند. APISIX نیز باید همان مرز را اعمال
  کند.
- roleهای پشتیبانی‌شده: `super-admin`, `admin`, `editor`, `viewer`؛ enforcement
  با permission انجام می‌شود، نه صرفاً نام role.

JWT داخلی با issuer، audience و algorithm ثابت `HS256` verify می‌شود. کلید JWT و
کلید encryption باید مستقل، random و در secret manager باشند. rotation آن‌ها
نیازمند logout sessionهای قبلی یا window سازگاری کنترل‌شده است.

### Cookie و CSRF

- Production: `Secure`, `HttpOnly` برای token/session، `SameSite=Lax`.
- Chrome/Edge، Firefox و Safari/WebKit باید Portal Shell را به‌صورت first-party و
  روی HTTPS باز کنند؛ `/api` همان origin عمومی را استفاده می‌کند و cookieهای
  host-only به third-party cookie یا storage مرورگر وابسته نیستند. در Safari
  Private Browsing یا WebView محدود، unavailable بودن storage نباید login یا
  navigation را متوقف کند.
- mutationهای authenticated با double-submit CSRF محافظت می‌شوند.
- پاسخ‌های auth `Cache-Control: no-store` دارند.
- TTL index روی `purgeAt` در `authsessionentities` sessionهای منقضی را پاک
  می‌کند. چون `autoIndex` production خاموش است، این index و همه indexهای دیگر
  schemaها را تیم دیتابیس طبق [ایندکس‌های MongoDB](mongodb-indexes.md) می‌سازد.

## 5. تنظیم محیط

### اجرای development محلی

`docker-compose.yml` MongoDB، راه‌انداز replica set و Redis محیط development را
اجرا می‌کند و پورت‌های دیتابیس را صرفاً روی loopback میزبان publish می‌کند.
تنظیمات توسعه را در فایل محلی `.env/.local/.backend`، فایل معمولی `.env` در ریشهٔ مخزن یا محیط پردازش فراهم کنید. متغیرهای پردازش اولویت دارند. [فهرست الزامی backend](../../apps/bon3-control/src/config/required-runtime-variables.json) نام‌های جاری را مشخص می‌کند. برای کلیدهای قدیمی `METABASE_*` در فایل نمونه، نام متناظر `BON3_*` را از همین فهرست بردارید. اطلاعات اتصال و کلیدهای توسعهٔ Metapod و Metadoc را از محیط خودتان تأمین کنید.

برای استفاده از Compose محلی، `MONGODB_HOSTS=127.0.0.1:27017`، `MONGODB_REPLICA_SET=rs0` و `REDIS_URL=redis://127.0.0.1:6379` را تنظیم کنید. دو frontend درخواست‌ها را به API روی پورت ۴۳۰۱ می‌فرستند. `BON3_ENVIRONMENT=development`، `BON3_ADMIN_HOST=127.0.0.1` و `BON3_ADMIN_PORT=4301` را تنظیم کنید.

```bash
pnpm run dev:check
pnpm run dev
```

دستور اول Docker Engine، Compose، Node و pnpm، وجود تنظیمات backend و آزاد بودن پورت‌های ۴۲۰۰، ۴۳۰۱ و ۴۳۰۳ را بررسی می‌کند. دستور دوم همین بررسی‌ها را انجام می‌دهد، وابستگی‌ها را با lockfile نصب می‌کند و MongoDB و Redis را بالا می‌آورد. پس از موفقیت `mongo-init` و healthcheck هر دو سرویس، API و دو frontend در ترمینال اجرا می‌شوند. API هنگام شروع مقادیر تنظیمات را نیز اعتبارسنجی می‌کند. مسیر `/api/readyz` آمادگی API را اعلام می‌کند.

با `Ctrl+C` برنامه‌ها متوقف می‌شوند. برای دیدن وضعیت زیرساخت `docker compose ps` و برای متوقف‌کردن آن `docker compose down` را اجرا کنید. داده‌ها در volumeها حفظ می‌شوند.

فایل نمونه قابل تحویل:

`docs/operations/metabase-control.production.env.example`

ماتریس کامل هر سه محیط و فایل‌های نمونه در
[`environments.md`](./environments.md) قرار دارد.

قواعد:

1. secret واقعی در Git، image یا Compose commit نشود.
2. URLهای داخلی نباید `127.0.0.1` باشند مگر dependency در همان container باشد.
3. Service Registry allowlist پویا برای مقصدهای proxy است: URL فقط از رکورد
   ثبت‌شدهٔ service registry خوانده می‌شود و هرگز از درخواست widget/header گرفته
   نمی‌شود. Base URL فقط بخش قبل از مسیر ثابت
   `/api/<service>/<version>/...` است و proxy این مسیر را هنگام ارسال upstream
   حفظ می‌کند. مقصدها فقط از API مدیریتی دارای مجوز تغییر می‌کنند؛ تغییر آن‌ها
   نیازمند تغییر env یا deploy نیست.
4. `SWAGGER_ENABLED=false` در production؛ برنامه هیچ داده‌ای را در startup
   ایجاد نمی‌کند.
5. `METADOC_API_KEY` در stage/production اجباری است، فقط از secret manager
   تزریق می‌شود و نباید در log، image یا فایل نمونه قرار گیرد.
6. اولین Super Admin فقط از API/UI داخلی و یک‌بارمصرف setup ساخته شود؛ هیچ
   bootstrap secretای روی workload یا env قرار نگیرد.
7. `BON3_UPSTREAM_TLS_INSECURE=true` بررسی certificate را برای همهٔ
   فراخوانی‌های HTTP بک‌اند (proxy، Metapod و Metadoc) و همهٔ hostها خاموش
   می‌کند؛ مقدار پیش‌فرض خاموش است و مقدار غیر از `true`/`false` startup را متوقف
   می‌کند. در این حالت token کاربر و `METADOC_API_KEY` روی TLS بدون احراز هویت
   مقصد ارسال می‌شوند. اتصال MongoDB، Redis و OTLP از این متغیر اثر نمی‌گیرد.

## 6. Build و artifact

فرمان‌های کامل build/tag/push سه image، topology مسیرهای gateway و الزام‌های
MongoDB/Redis در [`image-handoff.md`](./image-handoff.md) قرار دارد.

نسخه‌های مبنا:

- Node.js 24 در image runtime
- NestJS 11
- Angular 22
- Nx 23
- TypeScript 6.0
- pnpm 12 (`packageManager`)

Quality gate:

```bash
pnpm install --frozen-lockfile --ignore-scripts
NX_DAEMON=false NX_ISOLATE_PLUGINS=false pnpm exec nx lint bon3-control
NX_DAEMON=false NX_ISOLATE_PLUGINS=false pnpm exec nx test bon3-control --runInBand
NX_DAEMON=false NX_ISOLATE_PLUGINS=false pnpm exec nx e2e bon3-control
NX_DAEMON=false NX_ISOLATE_PLUGINS=false pnpm exec nx test portal-shell
NX_DAEMON=false NX_ISOLATE_PLUGINS=false pnpm exec nx build bon3-control --configuration=production
NX_DAEMON=false NX_ISOLATE_PLUGINS=false pnpm exec nx build bon3-control-portal --configuration=production
NX_DAEMON=false NX_ISOLATE_PLUGINS=false pnpm exec nx build portal-shell --configuration=production
docker build \
  -f apps/bon3-control/Dockerfile \
  -t bon3-control:$GIT_SHA .

docker build \
  -f apps/portal-shell/Dockerfile \
  -t bon3-portal-shell:$GIT_SHA .

docker build \
  -f apps/bon3-control-portal/Dockerfile \
  -t bon3-control-portal:$GIT_SHA .
```

### Acceptance روی محیط مقصد

ابتدا smoke عمومی، config، auth-config، dashboard و بسته‌بودن preview را اجرا
کنید:

```bash
ACCEPTANCE_BASE_URL=https://api.example.com \
ACCEPTANCE_PORTAL=bon3 \
ACCEPTANCE_LOCALE=fa \
pnpm run acceptance:production
```

برای ادامه login/OTP، credential حساب تست اختصاصی را از secret runner تزریق
کنید. script هیچ password یا tokenی چاپ نمی‌کند:

```bash
ACCEPTANCE_LOGIN_PHONE=0912xxxxxxx \
ACCEPTANCE_LOGIN_PASSWORD='from-secret-store' \
ACCEPTANCE_LOGIN_OTP=12345 \
pnpm run acceptance:production
```

ثبت‌نام و تغییر رمز state بیرونی را تغییر می‌دهند و فقط روی identity تست و با
`ACCEPTANCE_ENABLE_MUTATING_AUTH=true` اجرا می‌شوند. متغیرهای لازم در script
`tools/acceptance/bon3-control-production.mjs` fail-fast بررسی می‌شوند.
تست resend به‌دلیل cooldown/rate-limit پیش‌فرض خاموش است و فقط با
`ACCEPTANCE_TEST_RESEND=true` و پس از رعایت `resend_after` محیط مقصد اجرا شود.
OTP ثابت فقط در محیط production-like مخصوص تست مجاز است. تست مستقیم Metadoc با
collection موجود در `docs/metadoc` انجام می‌شود.

پکیج‌های Teyf از registry خصوصی با CA سازمانی دریافت می‌شوند. گواهی عمومی
`certificates/fam-root-ca.crt` فقط trust anchor مربوط به `repo.fam724.ir` است؛
برای اینکه Dockerfile بتواند `pnpm install --frozen-lockfile` را با TLS معتبر اجرا کند در repository
version-control شده است. این فایل credential یا secret نیست. هر تغییر آن باید
با fingerprint مورد تأیید تیم DevOps review شود. build بدون CA معتبر با
`DEPTH_ZERO_SELF_SIGNED_CERT` متوقف خواهد شد. استفاده از `strict-ssl=false` یا
`NODE_TLS_REJECT_UNAUTHORIZED=0` ممنوع است.

`pnpm-lock.yaml` ممکن است برای package خصوصی، tarball را از repository
`npm-hosted` ثبت کند؛ این URL معتبر باید همان‌طور مصرف شود. تنظیم
`replace-registry-host=always` ممنوع است، چون npm آن را زیر مسیر `npm-group`
بازنویسی می‌کند و URL نامعتبر `npm-group/repository/npm-hosted/...` می‌سازد.

### GitLab CI/CD

فایل `.gitlab-ci.yml` فقط روی branch اصلی `main` اجرا می‌شود. برای هر application
یک job مستقیم وجود دارد که version را محاسبه، image production را build و به Nexus
push می‌کند و در پایان Git tag همان نسخه را می‌سازد. stage یا pipeline واسط برای
preflight، verify یا tag وجود ندارد.

قواعد path از dependency graph Nx مشتق شده‌اند: تغییر محدود به
`apps/<name>/` فقط image همان application را می‌سازد و تغییر یک library فقط
imageهایی را rebuild می‌کند که به آن وابسته‌اند. lockfile، certificate،
workspace-tooling و configuration ریشه عمداً هر سه image را rebuild می‌کنند.
هر job از tag `buildcache` همان application به‌عنوان inline Docker cache استفاده
و پس از publish موفق آن را به‌روزرسانی می‌کند؛ cache هرگز deploy نمی‌شود.

نصب dependencyها و build روی runner و داخل image `NODE_IMAGE` اجرا می‌شود، نه
داخل `docker build`. pnpm store و npm cache در
`/home/gitlab-runner/.cache/bon3-workspace` (مسیر cache تعیین‌شده توسط
operations روی shell runnerها) بین jobها می‌ماند.
`tools/release/build-image-artifacts.sh ci` خروجی را با همان چیدمانی که image
کپی می‌کند در `.ci-artifacts` می‌سازد و `docker build` آن را با
`--build-context artifacts=.ci-artifacts` جایگزین stage `artifacts` در Dockerfile
می‌کند؛ پس stageهای build داخل Dockerfile در CI اجرا نمی‌شوند. build محلی و
compose بدون این context همان stageها را اجرا می‌کنند و از همین script استفاده
می‌کنند، پس محتوای image در هر دو مسیر یکی است.

Tag قرارداد انتشار و نسخهٔ image است. الگوها دقیقاً این‌ها هستند:

```text
bon3-control-v0.1.0
bon3-control-portal-v0.1.0
bon3-portal-v0.1.0
```

هر job فقط یک image را publish می‌کند: به‌ترتیب `bon3-control`،
`bon3-control-portal` و `bon3-portal`. Nexus برای هر release دو tag
immutable دریافت می‌کند: نسخهٔ SemVer و traceability tag
`sha-<full-commit-sha>`. `latest` و tag کانال mutable ساخته نمی‌شوند و نباید deploy
شوند. پس از push موفق image، Git tag متناظر نیز ثبت می‌شود. branchهای دیگر، merge
request، stage و development عمداً در CI فعلی job ندارند.

پس از موفقیت همهٔ jobهای image انتخاب‌شده، job `gitops:update` نسخهٔ دقیق
منتشرشده را از artifact همان pipeline می‌خواند و فایل‌های زیر را در
`GITOPS_PROJECT` و `GITOPS_BRANCH` با یک commit اتمیک به‌روزرسانی می‌کند.
در نصب تازه این manifestها را پیش از اولین انتشار بسازید:

| Image                 | Manifest                       |
| --------------------- | ------------------------------ |
| `bon3-control`        | `bon3-control/aio.yaml`        |
| `bon3-control-portal` | `bon3-control-portal/aio.yaml` |
| `bon3-portal`         | `bon3-portal/aio.yaml`         |

فقط فیلد block-style و literal `image:` با repository دقیق
`NEXUS_IMAGE_PREFIX/<image>` تغییر می‌کند؛ quote، comment و سایر imageها حفظ
می‌شوند. نبود image مورد انتظار یا نسخهٔ جدیدتر در manifest باعث شکست job
می‌شود. در قالب‌های inline/Helm ابتدا updater باید متناسب با قالب واقعی تغییر کند.
تغییر هم‌زمان فایل‌ها با `last_commit_id` کنترل می‌شود؛ خطای API یا conflict
pipeline را قرمز می‌کند و نباید نادیده گرفته شود. اگر هیچ imageای منتشر نشده
باشد، job ابتدا اتصال و دسترسی branch مقصد را بررسی و سپس بدون تغییر خارج می‌شود.

متغیر CI/CD جدید `GITOPS_TOKEN` باید masked و protected باشد: یک Project Access
Token متعلق به مخزن مقصد با scope `api` و اجازهٔ commit روی branch محافظت‌شدهٔ
`main` (معمولاً Maintainer طبق policy مخزن). این توکن با `RELEASE_TOKEN` جداست؛
آن توکن همچنان فقط tagهای مخزن کد را push می‌کند. Runner/container باید به API
GitLab داخلی دسترسی شبکه داشته باشد؛ job از گواهی عمومی اختصاصی GitLab در
`tools/release/gitlab-ca.crt` برای TLS استفاده می‌کند. هنگام rotation گواهی GitLab،
این فایل نیز باید با trust anchor تأییدشده به‌روز شود. این‌ها متغیرهای CI هستند و
به env برنامه‌ها یا Compose اضافه نمی‌شوند.

روی Shell runner لینوکسی، container این job با `--network host` اجرا می‌شود و
آدرس IPv4 مربوط به `CI_SERVER_HOST` با `getent` روی runner حل و با `--add-host`
به container داده می‌شود. این کار دسترسی GitLab را از DNS/route شبکهٔ bridge
Docker مستقل می‌کند؛ TLS همچنان با نام اصلی GitLab و گواهی اختصاصی بررسی می‌شود.
خطای اتصال شامل کد امنی مانند `ENOTFOUND` یا `UND_ERR_CONNECT_TIMEOUT` است؛
توکن، body پاسخ و جزئیات خام exception در log چاپ نمی‌شوند.

CI مستقیماً Argo CD را صدا نمی‌زند. اگر Application مقصد از قبل automated sync
داشته باشد، commit می‌تواند rollout خودکار را فعال کند. برای تأیید دستی، policy
آن Application باید manual باشد؛ سپس در Argo CD، Refresh و بررسی diff و Sync
انجام شود. موفقیت job GitOps به معنی Healthy بودن deployment نیست.

در شکست GitOps پس از publish، فقط `gitops:update` را تا قبل از انقضای artifactها
(۷ روز) Retry کنید؛ build را برای همین نسخه دوباره اجرا نکنید. Retry از config
همان commit قدیمی استفاده می‌کند؛ اصلاح `.gitlab-ci.yml` روی pipeline قدیمی اعمال
نمی‌شود. در این حالت operator می‌تواند artifactهای همان jobهای موفق را دریافت،
موفقیت و یکسان‌بودن pipeline آن‌ها را تأیید و updater اصلاح‌شده را با همان
`.release-output` اجرا کند؛ نسخه‌ها از artifact گرفته می‌شوند، نه حدس از آخرین tag. اجرای مجدد با
نسخهٔ یکسان no-op است. اگر pipeline قدیمی‌تر از نسخهٔ manifest باشد، نسخه پایین
آورده نمی‌شود. Rollback با revert کردن commit مربوط در مخزن applications و سپس
Sync در Argo انجام می‌شود؛ updater برای rollback عمدی استفاده نمی‌شود.

در merge به `main` مقدار پیش‌فرض input برابر `auto` است؛ بنابراین
`rules:changes` فقط job applicationهای affected را به‌صورت خودکار فعال می‌کند.
در اجرای دستی pipeline می‌توان input `project` را روی `all` یا یکی از
`bon3-control`، `portal-shell` و `bon3-control-portal` گذاشت. همهٔ buildها
با configuration production هستند. هر سه job از resource group مشترک
`bon3-production-release` استفاده می‌کنند؛ بنابراین حتی در حالت `all` یا
affected شدن هم‌زمان چند application، build/push imageها یکی‌یکی اجرا می‌شود.

### Versioning و changelog

version workspace در `package.json` منبع نسخهٔ applicationها نیست. هر application
release مستقل خودش را دارد و Git tag منبع حقیقت version image است. پس از merge به
`main`، pipeline applicationهای affected را build/publish می‌کند و بر اساس
Conventional Commitهای همان push نسخه را به‌طور خودکار تعیین می‌کند. هر تغییر
affected حداقل patch release دارد تا merge موفق هیچ‌وقت بدون image versioned
باقی نماند:

| Commit                                     | bump  |
| ------------------------------------------ | ----- |
| هر commit دیگر، از جمله `fix` و `perf`     | patch |
| `feat(...)`                                | minor |
| `type(...)!:` یا footer `BREAKING CHANGE:` | major |

تغییرات صرفاً documentation/CI که در مسیرهای dependency یک application قرار
ندارند، در حالت `auto` هیچ imageای تولید نمی‌کنند. برای rebuild صریح همان revision
از اجرای دستی و input پروژه استفاده می‌شود.

job پس از build و push موفق، tag متناظر را مستقیماً ایجاد می‌کند. بنابراین برای
نمونه یک merge دارای `fix(control): ...` پس از baseline فعلی، خودکار
`bon3-control-v1.0.7` و image `bon3-control:1.0.7` را تولید می‌کند.

baselineهای دستی Nexus در `tools/release/release-baselines.json` ثبت شده‌اند؛ اولین
release Git-tagged از این نسخه شروع می‌شود. ابزار changelog برای release note دستی
و audit history باقی می‌ماند، اما CI مسیر build/push را به آن وابسته نمی‌کند.

برای runner متغیرهای protected و masked زیر لازم است:

```text
NEXUS_USER
NEXUS_PASSWORD
RELEASE_TOKEN
```

Runner دارای tag `meta-apps-builder-second` از Shell executor استفاده می‌کند. روی host
نصب Node یا npm لازم نیست، اما وجود Docker CLI، دسترسی کاربر `gitlab-runner` به
Docker daemon، امکان pull از `repo.fam724.ir` و trust شدن CA سازمانی برای Docker
daemon الزامی است. Dockerfileها برای certificate سازمانی به `apt-get`، DNS عمومی
Debian یا Docker Hub وابسته نیستند؛ `NODE_EXTRA_CA_CERTS` و `NPM_CONFIG_CAFILE`
مستقیماً certificate version-controlled سازمان را مصرف می‌کنند و همهٔ base imageها
از Nexus خوانده می‌شوند: `repo.fam724.ir/container-group/node:24-bookworm-slim` و
`repo.fam724.ir/container-group/nginxinc/nginx-unprivileged:1.28-alpine`.
بنابراین Runner فقط باید به DNS، TLS و مسیر شبکهٔ `repo.fam724.ir` دسترسی داشته باشد.

پیش از ثبت runner، تیم عملیات باید CA موجود در
`certificates/fam-root-ca.crt` را در host runner و Docker daemon trust کند. برای
runner مبتنی بر Debian/Ubuntu، دستورهای یک‌بارهٔ زیر کافی است (در توزیع دیگر
معادل trust-store همان سیستم‌عامل اجرا شود):

```bash
sudo install -D -m 0644 certificates/fam-root-ca.crt \
  /usr/local/share/ca-certificates/fam-root-ca.crt
sudo update-ca-certificates
sudo install -D -m 0644 certificates/fam-root-ca.crt \
  /etc/docker/certs.d/repo.fam724.ir/ca.crt
sudo systemctl restart docker
sudo -u gitlab-runner docker pull \
  repo.fam724.ir/container-group/node:24-bookworm-slim
```

این certificate فقط trust anchor عمومی سازمان است؛ API key، password یا Docker
credential نباید در repository یا image قرار گیرد. اگر runner و Docker daemon
روی دو host متفاوت‌اند، همین CA باید روی هر دو host نصب شود.

credentialها باید `masked` و `protected` بمانند. IP داخلی Nexus در CI روی
`10.17.60.1` تعریف شده و فقط برای `--add-host` مصرف می‌شود تا نصب pnpm در
container build روی runner و مرحله‌های `RUN pnpm` داخل BuildKit نیز Nexus را
resolve کنند. `RELEASE_TOKEN` باید
یک Project Access Token با role حداقل Maintainer و scope فقط `write_repository`
باشد؛ این token فقط release tag را push می‌کند. branch `main` و tag
patternهای `bon3-control-v*`، `bon3-control-portal-v*` و
`bon3-portal-v*` نیز باید protected باشند تا فقط pipeline مورد اعتماد بتواند
image production منتشر کند. برای تغییر password یا token فقط مقدار GitLab CI/CD
Variable عوض می‌شود؛ هیچ secretای در repository، compose یا image قرار نمی‌گیرد.

نسخه pnpm در Dockerfileها و CI از `packageManager` در `package.json` خوانده می‌شود
تا با `pnpm-lock.yaml` یکسان بماند؛ تغییر Node image یا pnpm باید همراه با
بازسازی و review lockfile انجام شود.

deploy production باید با digest یا tag نسخه‌ای SemVer انجام شود؛ deploy با
`latest` ممنوع است. image با user غیر root، filesystem read-only و capabilityهای
حذف‌شده اجرا می‌شود.

### dependency و container security gate

CI سازمانی باید حداقل lockfile، dependencyهای runtime، SBOM و image نهایی را
scan کند و نتیجه را کنار artifact همان commit نگه دارد. در زمان تهیه این سند،
endpoint استاندارد `npm audit` روی Nexus سازمان پاسخ `400` می‌دهد و اعلام
می‌کند که Nexus Lifecycle یا Nexus Firewall پیکربندی نشده است؛ بنابراین خروجی
تعداد vulnerabilityهای `pnpm audit` به‌تنهایی قابل triage و قابل استناد نیست. تیم
عملیات/امنیت باید یکی از این دو محصول یا scanner تأییدشده سازمان را فعال کند.

release policy پیشنهادی:

- critical بدون exception امنیتی: صفر؛
- high قابل exploit در runtime: صفر یا exception زمان‌دار با owner؛
- dependencyهای dev از runtime image حذف شوند؛
- SBOM با فرمت CycloneDX یا SPDX و digest image نگهداری شود؛
- image base و dependencyها حداقل ماهانه و در رخداد امنیتی فوراً rebuild شوند.

خاموش‌کردن TLS verification یا اجرای خودکار `npm audit fix --force` مجاز نیست؛
دومی می‌تواند قرارداد Angular/Nest/Nx را با upgrade شکسته تغییر دهد.

## 7. ترتیب deployment

1. backup و ثبت restore point MongoDB.
2. تیم دیتابیس indexهای محیط مقصد را طبق [ایندکس‌های MongoDB](mongodb-indexes.md)
   بررسی و در صورت نیاز می‌سازد (چک داده تکراری پیش از هر index unique).
   برای rollout تم کاربر، بعد از migration ابتدا `bon3-control` و سپس
   `portal-shell` منتشر شود. rollback هر دو binary سازگار است و collection و
   index افزایشی باید برای بازگشت دوباره نسخه جدید نگه داشته شوند.
3. برای پورتالی که KYC مستقل دارد (مثلاً Metati)، پس از ایجاد Super Admin
   (مرحله ۴) در Control Portal ← مدیریت پورتال، چک‌های KYC (route، layout و
   proxy) را خاموش و ذخیره کنید. این کار هم‌زمان KYC guard فرانت، فیلتر
   page/menu و کنترل KYC پروکسی را غیرفعال می‌کند؛ rollback روشن کردن دوباره
   همان چک‌ها از همان فرم است. داده مستقیم در MongoDB تغییر داده نمی‌شود.

4. اگر collection کاربران خالی است، از شبکه داخلی `/setup` را باز و اولین
   Super Admin را ایجاد کنید. سرویس پس از اولین ایجاد fail-closed است.
5. آماده بودن Redis، Metapod و Metadoc و عبور contract testها.
6. upload و activate کردن هر سه فایل release ویجت authentication بن سه.
7. assign کردن release فعال به `bon3.authWidgetId`؛ ترتیب معکوس رد می‌شود.
8. deploy یک replica canary از `bon3-control`.
9. بررسی `/api/healthz` و `/api/readyz`.
10.   حذف secret-file/Job و سپس ورود Super Admin و تغییر اجباری رمز.
11.   smoke login/OTP، `/me`، portal config، rendered dashboard و object
      upload/read؛ حذف فیزیکی تا زمان اضافه‌شدن قرارداد delete/retention در
      Metadoc انجام نمی‌شود.
12.   افزایش تدریجی replica و سپس deploy frontendهای hashed/static.
13.   پایش error rate و latency حداقل یک بازه کامل ترافیکی.

انتشار آیکن `.lottie` صفحه و Teyf ۱.۵.۲ ترتیب مستقل خود را دارد: ابتدا API،
سپس Portal Shell همراه shared widget runtime، و در پایان Control Portal جدید.
تا قبل از آماده‌شدن Shell نباید آیکن `.lottie` روی صفحهٔ منتشرشده قرار گیرد.
جزئیات smoke و بازگشت بدون حذف فایل‌های Metadoc در
[قرارداد آیکن صفحه](../apps/page-icons.md) آمده است.

`healthz` فقط زنده بودن process است. `readyz` MongoDB و Redis را چک می‌کند و
نباید برای liveness استفاده شود. orchestrator باید ترافیک را فقط به pod آماده
بفرستد و هنگام shutdown فرصت drain بدهد.

## 8. Backup، restore و retention

### reset کامل محیط local یا ephemeral

این دستور همه داده‌های MongoDB و Redis محیط Compose جاری را غیرقابل‌بازیابی حذف
می‌کند و فقط برای local، test یا محیط ephemeral مجاز است:

```bash
docker compose down --volumes --remove-orphans
docker volume ls --format '{{.Name}}' | grep -E 'bon3_(mongo|redis)_data'
```

خروجی دستور دوم باید خالی باشد. اگر نام project قدیمی Compose تغییر کرده، تیم
عملیات باید ابتدا mount هر volume باقی‌مانده را با `docker inspect` بررسی کند و
فقط volume دقیق Mongo/Redis همان محیط را حذف کند. اجرای `docker volume prune`،
حذف wildcard یا اجرای این فرآیند در production ممنوع است. در production reset
دیتابیس فرآیند deploy نیست و فقط با change request، backup قابل restore و تأیید
مالک داده انجام می‌شود.

### MongoDB

- snapshot روزانه و point-in-time recovery مطابق RPO کسب‌وکار.
- encryption at rest و TLS اجباری.
- restore drill حداقل فصلی روی محیط جدا.
- retention sessionها توسط TTL؛ catalog و releaseها بدون retention خودکار.

### Redis

داده Redis cache/rate-limit است و source of truth نیست. برای بازیابی باید امکان
شروع Redis خالی وجود داشته باشد. persistence اختیاری است؛ اگر فعال شد secret و
TLS همچنان الزامی‌اند.

### Metadoc

versioning، retention، malware scan، lifecycle و backup object storage مسئولیت
Metadoc است. MongoDB فقط object key/URL را نگه می‌دارد؛ حذف object نباید بدون
بررسی reference انجام شود.

## 9. Observability و alertها

logهای `bon3-control` روی stdout/stderr به‌صورت یک خط JSON بدون رنگ با قالب
ECS نوشته می‌شوند و collector آن‌ها را از stdout پاد می‌خواند؛ برنامه هیچ وابستگی
یا اتصال مستقیمی به Elastic ندارد. همهٔ `Logger`های Nest و `AsyncLogService` این
قالب را دارند. فیلدهای اصلی: `@timestamp`، `log.level`، `log.logger`، `message`،
`service.*`، `event.action`، `event.dataset`، `event.duration` (نانوثانیه)،
`trace.id`، `span.id`، `http.request.id`، `http.request.method`،
`http.response.status_code`، `url.path`، `user.name`، `labels.portal`،
`labels.lang`، `tags` و `error.*`. فیلدهای اختصاصی برنامه فقط زیر `bon3.*`
قرار می‌گیرند. مقدارهای `body` و `query` رشتهٔ JSON با سقف ۴۰۹۶ کاراکتر هستند و
`code` و `responseCode` همیشه رشته‌اند تا mapping در Elasticsearch تداخل پیدا
نکند.

token، cookie، password، national code و body حساس نباید log شود؛ تنها استثنا برچسب‌های کاربر در trace است که پایین‌تر آمده. `X-Request-ID`
از ingress تا Metapod/Metadoc propagate می‌شود.

فراخوانی‌های Proxy در Elastic با `tags: [api_call, proxy, upstream, <service>]`
قابل جست‌وجو هستند. رکورد شامل request/trace ID محلی و upstream، request امن،
response header، response body خطا، status، outcome و duration است. response body
موفق فقط metadata اندازه دارد. مقادیر credential در header و فیلدهای حساس body با
`[REDACTED]` جایگزین می‌شوند؛ body غیر JSON، فایل و payload بزرگ فقط به‌صورت metadata
ثبت می‌شوند. `traceparent` نیز به backend مقصد propagate
می‌شود تا trace سرویس‌ها به هم متصل بماند.

هر درخواست در APM یک transaction است که برچسب‌هایش روی همان transaction و خطای آن
ثبت می‌شود (`observability/tracing/helper/request-span.ts`):

| برچسب در Elastic                                                      | معنی                                                                          |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `labels.bon3_portal`, `_lang`, `_channel`                             | پورتال، زبان و کانال درخواست                                                  |
| `labels.bon3_client_os`, `labels.bon3_client_browser`                 | سیستم‌عامل و مرورگر کاربر (`android`، `ios`، `chrome`، ...)                   |
| `labels.bon3_request_id`                                              | همان `X-Request-Id` که به سرویس مقصد می‌رسد؛ برای رفتن از لاگ بک‌اند به trace |
| `labels.bon3_error_code`                                              | کد خطای API؛ پیام خطا در APM همین کد است                                      |
| `labels.bon3_upstream_service`, `_host`, `_path`                      | سرویس مقصد proxy و مسیر آن                                                    |
| `numeric_labels.bon3_upstream_status`, `labels.bon3_upstream_outcome` | پاسخ مقصد و نتیجه (`success`، `business_error`، ...)                          |
| `labels.bon3_upstream_error_code`, `_request_id`                      | کد خطا و شناسهٔ درخواست مقصد                                                  |
| `labels.bon3_upstream_failure`                                        | نوع خطای شبکه (`dns`، `timeout`، ...)                                         |

اسم transaction درخواست‌های proxy شامل سرویس است (`GET /api/accounts/*path`) و
فراخوانی مقصد با `peer.service` در Service Map به اسم همان سرویس دیده می‌شود.
`portal-shell` نیز برچسب‌های `portal`، `lang`، `channel` و `page` را می‌فرستد و
page-load و route-change را با اسم صفحه ثبت می‌کند؛ مرورگر و سیستم‌عامل آن در
`user_agent.name` و `user_agent.os.name` است. نمونه KQL:

```text
labels.bon3_portal : "bon3" and labels.bon3_error_code : *
labels.bon3_upstream_service : "accounts" and labels.bon3_upstream_outcome : "server_error"
```

برچسب‌های `labels.bon3_user_username`، `labels.bon3_user_national_code` و
`labels.bon3_user_phone` هویت کاربر را به‌صورت خام در APM نگه می‌دارند: شماره
موبایل روی همهٔ درخواست‌های احراز هویت‌شده و نام کاربری و کد ملی فقط روی درخواست‌های
Proxy که توکن Metapod دارند. دسترسی به Kibana و دورهٔ نگهداری این داده‌ها باید
متناسب با اطلاعات شخصی محدود شود.

برچسب پورتالِ خوانده‌شده از header کلاینت فقط برای گزارش است؛ در مسیرهای پورتال،
`PortalResolverGuard` مقدار تأییدشده را جایگزین می‌کند. span مربوط به middleware،
Nest، Mongoose، net و dns عمداً ثبت نمی‌شود تا trace خوانا بماند.

حداقل dashboard/alert:

| شاخص                    | هشدار پیشنهادی                  |
| ----------------------- | ------------------------------- |
| HTTP 5xx rate           | بیش از 1% در 5 دقیقه            |
| p95 latency             | بیش از SLO سرویس در 10 دقیقه    |
| readiness failure       | بیش از 2 probe متوالی           |
| Metapod/Metadoc timeout | افزایش نسبت به baseline         |
| auth 401/429            | جهش غیرعادی بر اساس IP/portal   |
| Mongo pool saturation   | نزدیک max pool                  |
| Redis reconnect/error   | هر رخداد پایدار بیش از یک دقیقه |

Portal Shell یک Elastic RUM agent دارد و widgetها خطا را از bridge عمومی host
گزارش می‌کنند؛ هر widget نباید agent جداگانه نصب کند. RUM intake باید پشت
APISIX/Ingress، با rate limit و CORS محدود به originهای پورتال منتشر شود.
مسیر عمومی پیش‌فرض `/observability/apm/intake/v2/rum/events` است و gateway باید
prefix `/observability/apm` را حذف و درخواست را به `/intake/v2/rum/events` در
APM intake بفرستد؛ هیچ مسیر query/search مربوط به Elasticsearch عمومی نمی‌شود.
`traceparent` و در صورت فعال بودن `tracestate` باید بدون بازنویسی از APISIX عبور
کنند و در CORS allow-headers باشند.

NestJS/Spring/Go فقط OTLP را به Collector محلی یا gateway می‌فرستند. نمونه
Collector در `ops/observability/otel-collector.yaml` است و با batch، queue، retry
و memory limiter داده را به Elastic Managed OTLP/Elastic Agent gateway تحویل
می‌دهد. applicationها API key یا credential مربوط به Elastic را ندارند.

برای stack خوانا، pipeline با
`nx build portal-shell --configuration=observability` source map
مخفی می‌سازد. `.map`ها باید در CI با `service_name`، `service_version` یکسان با
RUM و `bundle_filepath` واقعی به Kibana `/api/apm/sourcemaps` upload و سپس پیش
از ساخت image عمومی حذف شوند. build عادی production عمداً source map ندارد.
container مربوط به Portal Shell در startup متغیرهای عمومی
`ELASTIC_RUM_ENABLED`، `ELASTIC_RUM_SERVICE_NAME`،
`ELASTIC_RUM_SERVICE_VERSION`، `ELASTIC_RUM_ENVIRONMENT`،
`ELASTIC_RUM_SERVER_URL`، `ELASTIC_RUM_TRANSACTION_SAMPLE_RATE` و
`ELASTIC_RUM_DISTRIBUTED_TRACING_ORIGINS` را به
`/config/observability.json` تبدیل می‌کند. `ELASTIC_RUM_SERVER_URL` باید endpoint
عمومی RUM پشت APISIX/Ingress باشد، نه آدرس داخلی `bon3-control` یا
Elasticsearch. API key یا secret داخل این مقادیر ممنوع است. نسخه هر widget باید
immutable باشد. labelها نباید phone/user/raw URL، query string، body، cookie یا
token باشند.

Widget repositoryهای ساخته‌شده از widget-kit برای همان مرحله CI باید build را
با `OBSERVABILITY_SOURCEMAPS=true` اجرا کنند. چون فقط host یک RUM agent دارد،
map هر widget باید برای هر deployment پورتال با `service_name` و
`service_version` همان Portal Shell و `bundle_filepath` واقعی و نسخه‌دار widget
upload شود؛ `widgetId` یک label تشخیصی است و کلید انتخاب sourcemap نیست. فقط سه
artifact رسمی authentication release منتشر می‌شوند و sourcemap
جزو release ویجت یا فایل Metadoc نیست.

## 10. Rollback و incident response

### rollback application

1. route ترافیک از canary ناسالم برداشته شود.
2. image قبلی immutable deploy شود.
3. migration فقط در صورت backward-compatible بودن rollback application انجام
   شود؛ migration مخرب ممنوع و الگوی expand/migrate/contract الزامی است.
4. cache Redis در صورت ناسازگاری schema قابل flush است؛ MongoDB بدون restore
   point پاک نشود.

### compromise secret

1. revoke/rotate gateway secret، Metadoc token و JWT/encryption key متناسب با
   scope رخداد.
2. sessionهای فعال revoke شوند.
3. logها با request ID و بازه زمانی بررسی شوند، بدون استخراج secret به ticket.
4. پس از rotation، smoke test و audit دسترسی انجام شود.

## 11. Definition of done عملیات

- DNS/TLS/APISIX routes و trusted-header stripping تست شده‌اند.
- env validation در startup پاس می‌شود.
- Swagger در production خاموش است و دیتابیس فقط از APIهای مدیریتی تغییر می‌کند.
- Mongo indexها و backup/restore تأیید شده‌اند.
- Redis TLS/auth و memory policy مشخص است.
- Metapod و Metadoc Postman contract collectionها پاس می‌شوند.
- auth widget فعال هر portal با SRI و localeهای `fa/en` assign شده است.
- release ویجت authentication شامل bundleهای `fa/en` و metadata است و هر
  bundle از 100KiB بیشتر نیست.
- build/test/container smoke سبز است.
- dashboard، alert، runbook و rollback owner دارند.
- web/PWA/Android/iOS فقط روی channel و domain مجاز قابل دسترسی‌اند.

## Communications / SSE

[Communications rollout and rollback](communications.md): replica-set prerequisite, reviewed indexes, gateway streaming, feature flag and disposable integration tests.
