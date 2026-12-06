# معماری بن سه

## ۱. هدف

بن سه یک control plane و runtime برای پورتال‌های چندمستاجری است. داده‌های مالی، ledger و منطق محصول بانکی در این platform نگهداری نمی‌شوند. platform فقط composition، authorization context، routing و اجرای widgetها را مدیریت می‌کند.

فهرست مدیریتی پورتال‌ها، موارد بایگانی‌شده را نیز نشان می‌دهد. حذف پورتال از
`DELETE /api/admin/portal-catalog/:portalName` با مجوز `admin.manage` انجام
می‌شود. پورتال داخلی `default` قابل حذف نیست و پورتالی که هنوز صفحه، مسیر یا
رکورد وابسته دارد با `portal_has_references` رد می‌شود. حذف موفق رکورد کاتالوگ
را برمی‌دارد و دامنه‌های آن را برای پورتال جدید آزاد می‌کند.

## ۲. Context diagram

```text
                         ┌─────────────────────┐
                         │ Control Portal      │
                         │ internal Angular UI │
                         └──────────┬──────────┘
                                    │
Browser/PWA/Native ── APISIX ───────┼──────> metabase-control
        │                           │              │
        │                           │              ├── MongoDB
        │                           │              ├── Redis
        │                           │              ├── Metapod
        │                           │              └── Metadoc
        v                           │
  portal-shell <────────────────────┘
        │
        └── localized remote widgets
```

## ۳. مسئولیت اجزا

### metabase-control

- مرز HTTP و BFF هر دو frontend؛
- catalog پورتال، صفحات، layout، channel و service registry؛
- authentication session/cookie و authorization؛
- release metadata، artifact upload/delete و cache invalidation؛
- service target resolution و محدودسازی upstream proxy؛
- primitive مشترک expected-revision و ثبت اتمیک audit برای mutationهای مدیریتی؛
- health، Swagger داخلی، structured logs و error mapping.

Controller transport را مدیریت می‌کند، service/facade use case را، repository persistence را و adapter integration بیرونی را.
مصرف‌کنندهٔ عملیات مدیریتی write و audit را با `AdministrativeOperationService`
در یک MongoDB transaction اجرا می‌کند. write باید expected revision را در predicate
اتمیک دیتابیس بررسی و revision را در همان update افزایش دهد؛ نبودن match داخل همان
transaction به `revision_conflict` تبدیل می‌شود. actor فقط از claim معتبر Control Portal
گرفته می‌شود و audit شامل شناسه داخلی actor، action، target و revisionهای لازم است؛
phone، secret و payload آزاد ذخیره نمی‌شوند. محیطی که این عملیات را اجرا می‌کند
باید MongoDB replica set یا sharded cluster با پشتیبانی transaction داشته باشد.

### metabase-control-portal

- application داخلی authoring و عملیات؛
- login دیتابیسی بدون OTP/Metapod/Keycloak؛
- frontend permission guard و UX role-aware؛
- portal/page/layout/release/user management.

این app منبع authorization نیست؛ backend تمام mutationها را دوباره enforce می‌کند.

### portal-shell

Branding هر پورتال شامل favicon مستقل است. فایل از Control Portal فقط از مرز
Metadoc آپلود می‌شود و Portal Shell آن را هنگام bootstrap روی `link[rel=icon]`
اعمال می‌کند. برای داده‌های قدیمی، لوگوی app/sidebar و سپس favicon متا fallback
است. Apple touch icon و manifest از آیکن‌های مربعی و maskable متا استفاده می‌کنند
تا لوگوی عریض پورتال به‌عنوان آیکن نصب PWA استفاده نشود. فایل‌های ICO، SVG، PNG
و WebP پذیرفته می‌شوند.

- resolve `portalName`، locale و channel؛
- render پورتال public یا protected؛
- host کردن authentication/content widget؛
- دریافت context/config/rendered schema فقط از metabase-control؛
- مدیریت direction، i18n، menu، layout و widget lifecycle.
- بارگذاری و اعمال تم ذخیره‌شده‌ی کاربر بعد از احراز session و پیش از mount ویجت‌ها.

#### Loading و مدیریت درخواست‌ها

- Loading با نوار نازک بالای صفحه (`GlobalProgressBar`) نمایش داده می‌شود؛ overlay
  مسدودکننده در Portal Shell استفاده نمی‌شود. هر درخواست HTTP، هر ناوبری router
  (از `NavigationStart` تا پایان/لغو/خطا) و `trackPromise` مربوط به IntentBus یک
  task است. نوار با ۱۲۰ms تأخیر ظاهر می‌شود تا درخواست‌های سریع فلش نزنند.
  درخواست‌های علامت‌خورده با `SKIP_GLOBAL_LOADING` نوار را نشان نمی‌دهند.
- ترتیب interceptorها: `loadingInterceptor` → `requestManagerInterceptor` → error/
  control/auth/request-id. چون loading بیرونی‌تر است، درخواستِ منتظرِ صف هم loading حساب می‌شود.
- `requestManagerInterceptor` (با `HttpRequestScheduler`): GETهای JSON هم‌زمان با
  همان URL و `withCredentials` یک call مشترک می‌گیرند؛ خطای آن‌ها فقط یک بار به
  interceptor خطا می‌رسد. همه‌ی متدها حداکثر ۶ درخواست هم‌زمان اجرا می‌کنند و صف
  با اولویت جدیدترین درخواست است. unsubscribe (destroy کامپوننت، `switchMap`) درخواست
  صف‌شده را حذف و درخواست در حال اجرا را abort می‌کند. برای استثنا از توکن
  `SKIP_REQUEST_MANAGER` استفاده شود. زمان انتظار در صف در timeoutهای سمت client
  (مثل ۱۰ثانیه‌ی `rendered()`) حساب می‌شود.

#### Layout صفحه

- هر slot ویجت با `@defer (on viewport; prefetch on idle)` و placeholder spinner
  رندر می‌شود؛ ویجت‌های زیر fold تا وارد viewport نشوند دانلود نمی‌شوند. `LayoutSlot`
  هنگام دانلود اسکریپت remote هم spinner وسط‌چین نشان می‌دهد (در صفحه‌ی تک‌ویجتی
  ارتفاع ناحیه‌ی قابل‌دید را می‌گیرد). در حالت dev با HMR، Angular همه‌ی `@defer`ها
  را eager بارگذاری می‌کند (NG0751)؛ رفتار lazy را فقط روی build production بسنجید.
- کاتالوگ سرویس‌ها (`listVisible`) فقط وقتی گرفته می‌شود که صفحه به آن نیاز دارد:
  بخش actions، دسته‌بندی سرویس‌ها یا ویجت بدون `widgetBuildUrl`/`widgetElementTag`.
- `padding` در schema صفحه توسط ادمین نوشته می‌شود: عدد بدون واحد (`"16"`) به `16px`
  تبدیل و مقدار نامعتبر حذف می‌شود. مقدار نامعتبر inline توسط مرورگر نادیده گرفته
  می‌شود و padding قبلیِ صفحه‌ی دیگر را باقی می‌گذاشت.
- منوی پایین موبایل `--shell-bottom-clearance` را تعریف می‌کند؛ مقدار آن از ابعاد
  واقعی منو مشتق می‌شود: ارتفاع نوار (`--shell-bottom-nav-height: 70px`) به‌علاوه‌ی
  فاصله‌ی زیر آن (`--shell-bottom-nav-inset: max(1rem, env(safe-area-inset-bottom))`)،
  یعنی حدود ۸۶px؛ در صفحه‌ی standalone صفر است. این متغیر ارثی است و ویجت‌ها هم
  می‌توانند از آن استفاده کنند (بخش Layout contract در `docs/packages/widget-runtime.md`). حداقل ارتفاع هر صفحه (عادی و full-bleed) برابر
  `100dvh` منهای همین مقدار است؛ با padding پایین `.content` دقیقاً یک صفحه‌ی
  ناحیه‌ی قابل‌دید می‌شود. بنابراین پس‌زمینه‌ی صفحه (رنگ و تصویر) حتی با محتوای کوتاه
  کل صفحه را می‌پوشاند و اسکرول اضافه نمی‌سازد. `100dvh` خالی روی صفحه‌ی عادی
  ممنوع است. والد صفحه نباید ارتفاع ثابت بگیرد: `lib-dashboard` از `min-height: 100%`
  استفاده می‌کند تا محتوای بلندتر، padding پایین shell را بعد از خودش داشته باشد و
  آخرین بخش زیر منو نرود.
- `viewport-fit=cover` فعال است و action bar (ارتفاع ۴۴px به‌علاوه‌ی `env(safe-area-inset-top)`)،
  topbar موبایل و منوی پایین safe-area را رعایت می‌کنند (ناچ/Dynamic Island).
- `-webkit-tap-highlight-color: transparent` روی `html` است؛ رنگ آبی پیش‌فرض مرورگر
  موبایل (`#33b5e5` با شفافیت ۴۰٪) روی آیتم‌های Teyf و منوی پایین ارثی است و بدون تغییر Teyf حذف می‌شود.
- دکمه‌ی بازگشت `not-found`/`forbidden` از `NavigationHistory` استفاده می‌کند: اگر
  ناوبری داخل اپ وجود نداشته باشد (PWA یا لینک مستقیم)، به داشبورد پورتال (یا `/` برای
  پورتال ناشناخته) می‌رود، نه `location.back()`.

#### عملکرد بارگذاری اولیه

- runtime مشترک ویجت‌ها (`metabase-angular-2.0.0.js`) یک ES module است: Angular،
  RxJS، Angular forms، تم صفحهٔ Teyf و map ‏`teyfComponentLoaders` از
  `@teyf/design-system/loaders` (حدود ۲۱۳KB gzip). هر کامپوننت Teyf یک chunk جدا با
  hash هگز در `widget-runtime/chunks/` است و فقط وقتی ویجتی که رندرش می‌کند لود شود
  دانلود می‌شود (مثلاً button و alert با Lit و Shoelace لازم حدود ۳۵KB gzip، یک بار در
  صفحه). روی صفحه فقط نسخهٔ Teyf بن سه هست؛ ارتقای minor آن همهٔ ویجت‌ها را بدون
  rebuild به‌روز می‌کند. bootstrap قالب منتظر chunkهای درخواست‌شدهٔ همان ویجت
  می‌ماند و promise پایان آن در `MetaBaseWidgets.ready[widgetId]` قرار می‌گیرد؛
  loader میزبان پیش از mount با timeout آن را بررسی می‌کند. خطای دانلود یا
  bootstrap به شکست resolve تبدیل می‌شود و script قابل retry می‌ماند.
  SRI ورودی ویجت به chunkهای پویای runtime تعمیم ندارد؛ نام hashدار برای cache
  است و chunkها باید از مسیر کنترل‌شدهٔ Host سرو شوند.
  پیش از 2.0.0 کل کاتالوگ Teyf زودهنگام داخل runtime بود
  (۵۸۹KB gzip، و پس از فرمت‌شدن تصادفی artifact حدود ۷۰۰KB).
- runtime با `<script defer>` در `<head>` نیست، چون تا دانلود و اجرای کامل آن Angular
  بوت نمی‌شد (حدود ۳.۵ ثانیه روی slow-4G). `index.html` فقط با
  `<link rel="modulepreload" fetchpriority="low">` آن را پیش‌دانلود می‌کند و
  `WidgetRuntimePreloader` وقتی main thread بیکار شد (`requestIdleCallback`) آن را از
  cache اجرا می‌کند (`ScriptLoaderService` با `type="module"`). ویجتی که زودتر mount
  شود همان بار در حال انجام را می‌گیرد؛ ترتیب مهم نیست. نشانی preload باید دقیقاً همان
  `METABASE_WIDGET_RUNTIME.scriptUrl` باشد.
- تم صفحهٔ Teyf در Portal Shell bundle جدای `teyf-theme.css` (`inject: false`) است و
  در `index.html` بدون مسدود کردن اولین رندر لود می‌شود (`data-teyf-theme`)؛ runtime
  فقط وقتی صفحه آن را ندارد (Control Portal هنگام پیش‌نمایش ویجت) تم را اضافه می‌کند.
  توکن‌های Teyf از توکن‌های تم بن سه (`--color-*`) پیروی می‌کنند.
- المان‌های Teyf در خودِ shell (`teyf-menu-item`، `teyf-icon`، `teyf-bottom-navigation`،
  `teyf-alert`) از adapterهای `@teyf/angular` در `imports` همان کامپوننت‌ها می‌آیند
  و در routeهای lazy یا داخل `@defer` رندر می‌شوند تا روی مسیر بحرانی نباشند. تا
  تعریف‌شدن، `styles.scss` با `:not(:defined) { visibility: hidden }` جایشان را نگه
  می‌دارد.
- service worker فایل‌های `widget-runtime/*.js` و `widget-runtime/chunks/*.js` را
  به‌صورت lazy cache می‌کند تا ویجت‌ها آفلاین هم بالا بیایند. chunkها hash هگز دارند
  و nginx آن‌ها را `immutable` cache می‌کند.
  هر المان Teyf جدید در قالب‌های shell را به همان فهرست اضافه کنید.
- `PortalBootstrapWarmup` chunk lazy مربوط به `@metabase-workspace/shell` و درخواست
  context پورتال را (از روی URL) همزمان با initializerها شروع می‌کند، چون router تا
  تمام‌شدن آن‌ها شروع نمی‌شود. رفتار guardها عوض نمی‌شود:
  `PortalRouteContextService.load` نتیجه را برای هر پورتال/زبان کش می‌کند.
- اندازه‌گیری (slow-4G، CPU چهار برابر کندتر، سرور gzip، همان داده‌ی پروداکشن):
  FCP ‏۵.۹ → ۳.۷ ثانیه، LCP ‏۸.۰ → ۶.۱ ثانیه، DCL ‏۴.۲ → ۲.۱ ثانیه. Lighthouse موبایل روی
  همان بیلد: FCP ‏۲.۷s، امتیاز ۰.۷۰. برای اندازه‌گیری:
  `pnpm dlx lighthouse <url> --only-categories=performance --form-factor=mobile`.
- گلوگاه‌های باقی‌مانده که در کد نیستند: گیتوی پروداکشن فقط HTTP/1.1 می‌دهد (ALPN برای
  h2 توافق نمی‌کند؛ Lighthouse حدود ۱.۵۷ ثانیه صرفه‌جویی تخمین می‌زند)؛ تصویر پس‌زمینه‌ی
  داشبورد (PNG ‏۱۷۵KB) عنصر LCP است و به WebP lossless حدود ۵۷KB می‌شود؛ خود runtime ‏۵۸۰KB
  gzip است (Lighthouse حدود ۳۳۰KiB آن را استفاده‌نشده می‌داند)؛ nginx عمداً برای runtime
  `no-cache` می‌گذارد (نام فایل content-addressed نیست) و همین مانده است.

- `index.html` در `nginx.conf` با `Cache-Control: no-cache, must-revalidate` سرو می‌شود، نه
  `no-store`. پوسته‌ی SPA داده‌ی کاربر ندارد و با ETag هر بار revalidate می‌شود؛ ولی
  `no-store` روی سند اصلی back/forward cache مرورگر را غیرفعال می‌کند و Back در موبایل/PWA
  کل اپ را دوباره بارگذاری می‌کند. پاسخ‌های auth همچنان `no-store` هستند.
- source mapها عمداً روی production منتشر نمی‌شوند (`nginx` برای `*.map` پاسخ 404 می‌دهد و
  build production بدون source map است؛ mapهای stage فقط به error tracker خصوصی می‌روند).
  آیتم «source maps» در Lighthouse بدون امتیاز است و نباید با عمومی‌کردن mapها «رفع» شود.

#### محدودیت‌های شناخته‌شده

- `MetabasePageService.rendered()` هر خطا (timeout، 5xx، قطع شبکه) را `null` می‌کند و
  `portalPageAccessGuard` آن را `not-found` می‌فهمد؛ خطای موقتی از «صفحه‌ی ناموجود» جدا نیست.
- ویجتی که ارتفاع خودش را `100dvh` می‌گیرد، روی صفحه‌ی دارای منوی پایین حدود ۱۰۰px اسکرول
  اضافه دارد؛ Host نمی‌تواند بدون بریدن ته ویجت آن را جبران کند. ویجت باید `100%` استفاده کند.
- آیکن نصب PWA/iOS ثابت است (`icons/icon-192/512`، `manifest.webmanifest`) و مثل favicon
  تب برای هر پورتال عوض نمی‌شود.

## ۴. Bootstrap پورتال

```text
request /
  -> domain-context resolves Host against portal catalog
  -> /:portalName/:lang/...

request /:portalName/:lang/...
  -> context endpoint validates portal/domain/channel
  -> missing portal => /not-found
  -> auth release absent => public continuation
  -> auth release present + no session => localized auth widget
  -> valid session => runtime page/config
```

دامنه‌ی public در browser به نام portal حدس زده یا hard-code نمی‌شود. endpoint
`/api/portal/domain-context` فقط از hostname درخواست server-side استفاده می‌کند و
دامنه‌های ناشناخته را fail-closed رد می‌کند. route صریح همچنان با domain policy
backend تطبیق داده می‌شود تا cross-portal routing ممکن نباشد.

Channel فقط platform/transport مجاز پورتال و origin آن را مشخص می‌کند. احراز هویت
policy کانال نیست: وجود `authWidgetId` روی خود پورتال، auth را برای تمام channelهای
فعال همان پورتال روشن می‌کند؛ نبود آن نیز پورتال را در همه channelها public نگه
می‌دارد.

این ترتیب از call زودهنگام `auth-config` یا `runtime-config` جلوگیری می‌کند و پورتال بدون login را معتبر نگه می‌دارد.

پوسته در دسکتاپ نیز طراحی فشرده با عرض حداکثر `500px` و سایدبار پنهان دارد.
`PageLayout` هنگام دریافت صفحه پیام بارگذاری نشان می‌دهد؛ پاسخ `null` یا چیدمان
بدون بخش و action bar، کارت محلی‌سازی‌شده با SVG و دکمهٔ تلاش دوباره دارد تا صفحه
سفید نماند. تلاش دوباره، دادهٔ صفحه را بدون reload مرورگر دریافت می‌کند. محتوای منتشرشده جای این پیام را می‌گیرد.

بیلد production وب حتی روی localhost از مسیر نسبی `/api` و پراکسی همان origin
استفاده می‌کند. پورت `4301` فقط fallback توسعهٔ محلی و اتصال emulator باقی می‌ماند.
تست مرورگر Control را با پورت مستقل `4311` اجرا می‌کند (`E2E_API_PORT` برای تغییر
آن)؛ Lighthouse نیز با `LHCI_API_ORIGIN` به همین نمونهٔ مستقل متصل می‌شود.

## ۵. مرز identity

دو realm مستقل وجود دارد:

| Realm         | Source of truth         | Flow                                                  |
| ------------- | ----------------------- | ----------------------------------------------------- |
| Control users | MongoDB `control_users` | phone/password، internal cookie، CSRF                 |
| Portal users  | Metapod                 | username/password، OTP، register/reset، token و `/me` |

Control Portal به Metapod یا Keycloak متصل نمی‌شود. Portal Shell نیز Metapod را مستقیم صدا نمی‌زند؛ metabase-control نقش BFF را دارد.

### Portal token custody

- challenge در cookie sealed و HttpOnly نگهداری می‌شود؛
- access/refresh token در server session به‌صورت encrypted ذخیره می‌شود؛
- browser فقط session cookie دریافت می‌کند؛
- verify OTP فقط token exchange است؛ `/me` call جدا در اولین صفحه protected است؛
- refresh rotation/revoke باید از contract Metapod تبعیت کند.

### Native biometric login

در اپ Capacitor، بیومتریک یک مسیر convenience روی همان ورود
username/password است و OTP پنج‌رقمی را حذف نمی‌کند. Authentication widget از
intentهای `portal.auth.biometric.*.v1` استفاده می‌کند. Portal Shell credential
را با `BIOMETRY_CURRENT_SET` در Keychain/Android Keystore نگه می‌دارد، هنگام
ورود آن را با prompt سیستم‌عامل باز می‌کند و خودش endpoint شروع ورود BFF را
صدا می‌زند. فقط حالت `otp_required` به widget برمی‌گردد. Browser و PWA این
قابلیت را unavailable اعلام می‌کنند و هیچ fallback روی storage وب ندارند.
Handlerها فقط در طول عمر authentication widget فعال ثبت می‌شوند و source id
ساخته‌شده توسط Host را در هر intent کنترل می‌کنند. `enable` نیز تنها پس از
موفقیت username/password و OTP، تأیید نشست توسط BFF و تطابق portal نشست با
portal جاری اجازه‌ی ذخیره‌سازی می‌دهد.

تنظیمات بیومتریک داخل content widget پروفایل از قرارداد جداگانه‌ی
`portal.content.biometric.{status|enable|forget}.v1` استفاده می‌کند. این
handlerها در طول عمر Shell احراز‌شده فعال‌اند، source id ساخته‌شده توسط Host
را فقط برای releaseهای versioned خانواده‌ی `widget-profile-*` می‌پذیرند و
عمداً action ورود ندارند. بنابراین profile می‌تواند وضعیت را نمایش دهد،
credential را پس از تأیید BFF ذخیره کند یا آن را حذف کند، اما نمی‌تواند مسیر
ورود authentication widget را اجرا کند. Browser/PWA همچنان `available: false`
می‌گیرند و هیچ fallback ذخیره‌سازی وب وجود ندارد.

### Native widget secure storage

ویجت‌های مجاز state امضا را در اپ فقط با intentهای
`device.storage.{get|set|remove|clear}` می‌خوانند یا تغییر می‌دهند. Portal Shell
شناسه release نصب‌شده و profile تأییدشده را به policy متصل می‌کند؛ scope کاربر
از payload ویجت پذیرفته نمی‌شود. Android داده محدودشده را با AES-GCM و کلید
Android Keystore و iOS آن را در Keychain نگه می‌دارد. Browser/PWA از این handler
استفاده نمی‌کنند و نبود plugin native هیچ fallback وبی ندارد. مالک فعلی state
امضا `widget-loan-*` است و policy از ابتدا `widget-digital-sign-*` را نیز برای
انتقال مالکیت می‌پذیرد. [قرارداد و rollout](widget-secure-storage.md).

### Native receipt export

Teyf مالک تولید تصویر/متن رسید است. در Capacitor از پلاگین `TeyfReceipt`
با promiseهای `saveImage`، `shareImage` و `shareText` استفاده می‌کند؛ native
فقط PNG محدودشده و متن را می‌پذیرد و URL یا هویت/credential دریافت نمی‌کند.
Photos add-only و MediaStore/انتخابگر سیستم مالک ذخیره‌اند و برگهٔ اشتراک متعلق
به سیستم‌عامل است. این capability به BFF، Metadoc یا intent احراز هویت وصل
نیست. در مرورگر/PWA، رفتار Web Share/download حفظ می‌شود؛ در native نبود
پلاگین خطاست و نباید به blob download و موفقیت کاذب تبدیل شود.
[قرارداد و rollout](../operations/README.md#ذخیره-و-اشتراک-رسید-در-native).

## ۶. Portal authorization و KYC

`/me` role/group/resource/scope و `kyc_level` را به BFF می‌دهد. Backend آن را به capabilityهای canonical تبدیل می‌کند و page/menu/widget را قبل از render فیلتر می‌کند.

```text
kycVisibility=all        -> registered + verified
kycVisibility=registered -> registered only
kycVisibility=verified   -> verified only
```

مرزهای KYC با `kycChecks` در portal catalog و به‌صورت مستقل برای route، layout
و proxy تنظیم می‌شوند؛ همه پورتال‌ها مجبور به استفاده از آن نیستند. رکوردهای
قدیمی `kycEnabled=true` را به هر سه مرز نگاشت می‌کنند. layoutهای قدیمی با نگاشت
`allowWithoutKyc: true -> all` و `false/undefined -> verified` خوانده
می‌شوند. همین matrix روی metadata صفحه نیز ذخیره می‌شود: menu فقط صفحه‌های
مجاز را برمی‌گرداند و endpoint رندر، دسترسی مستقیم به صفحه‌ی خارج از منو را
نیز کنترل می‌کند. policy آیتم‌ها پیش از ارسال rendered layout و در مرز proxy
backend اعمال می‌شود.

عدم تطابق سطح KYC در دسترسی مستقیم صفحه با خطای `403` قابل‌تشخیص از صفحهٔ
ناموجود است. Portal Shell برای خطای `kyc_required` صفحهٔ وضعیت KYC را نشان
می‌دهد، اما backend همچنان schema صفحهٔ محدودشده را برنمی‌گرداند.

## ۷. Widget architecture

تم فعال بخشی از `widgetContext` است. intent نسخه‌دار `portal.theme.set` فقط نام
تم پشتیبانی‌شده را می‌پذیرد. Portal Shell آن را از طریق BFF برای user و portal
نشست جاری ذخیره می‌کند و سپس نام و تمام tokenهای همان تم را روی Shell و همه
widgetها اعمال می‌کند. در ورود بعدی، preference ذخیره‌شده بر local storage مقدم
است. پورتال public که user یکتا ندارد، انتخاب تم را فقط local نگه می‌دارد.

حالت روشن/تاریک (`themeMode`: `light`، `dark` یا `system`) از پالت جداست: پالت
رنگ‌های برند را از بن سه می‌آورد و حالت فقط رنگ‌های پایهٔ صفحه (پس‌زمینه،
surface، متن و border) را عوض می‌کند. پیش‌فرض روی وب و native `system` است و
`prefers-color-scheme` را زنده دنبال می‌کند (WebView اندروید DayNight و iOS هم همین
را گزارش می‌کنند). انتخاب فقط روی همان دستگاه در تنظیمات local ذخیره می‌شود و
backend ندارد. Shell حالت نهایی را روی `data-theme` و `color-scheme` و پالت را روی
`data-palette` می‌گذارد. widgetها حالت را در `widgetContext.theme.mode` و
`resolvedMode` می‌خوانند و با intent `portal.theme-mode.set` (`{ mode }`) تغییرش
می‌دهند. رنگ سطح‌ها و tintهای تاریک (`--teyf-color-surface-raised` و
`--teyf-color-<palette>-50/100/200`) را Teyf از روی `data-theme="dark"` می‌سازد و
Shell آن‌ها را بازنویسی نمی‌کند. در حالت تاریک `backgroundColor` صفحه (که برای حالت روشن انتخاب شده) نادیده گرفته می‌شود. حالت
روشن/تاریک فقط مال Portal Shell است و با `THEME_MODE_ENABLED` در آن فعال می‌شود؛
hostهای دیگر مثل پنل کنترل همیشه روشن می‌مانند.

Widget production متعلق به repository مستقل تیم feature است. Host contract شامل custom element، context/config و event است. dependency مستقیم به internals workspace یا widget دیگر ممنوع است.

```text
release metadata
  -> localized URL + SRI + elementTag + runtime version
  -> shared runtime loaded once
  -> widget script loaded once per URL
  -> custom element verified
  -> context/config injected
  -> global widget styles enabled while mounted (page-global selectors scoped)
  -> cleanup on unmount (styles disabled again)
```

CSS سراسری ویجت (`<style id="metabase-widget-style-*">` که bundle در `head` می‌گذارد) توسط
`WidgetStyleScopeService` مدیریت می‌شود: استایل هر اسکریپت فقط تا وقتی حداقل یک نمونه‌ی
آن ویجت mount است فعال می‌ماند و هنگام mount سلکتورهای سراسری `*`، `html`، `body` و
`:root` به خودِ المان ویجت محدود می‌شوند (مثلاً `body { padding }` → `w-x { padding }`)،
تا reset ویجت روی Shell یا ویجت‌های دیگر و صفحات بعدی اثر نگذارد. ترکیب‌هایی مثل
`body.dark` عمداً بازنویسی نمی‌شوند. ویجت‌ها برای این کار نیازی به تغییر ندارند.

Authentication widget به portal assign می‌شود و در page slots ظاهر نمی‌شود. Content widget به slot/layout assign می‌شود.

## ۸. Service registry و backend proxy

هر backend مقصد مانند `metapay`، `metafin` یا `metaloan` یک `serviceKey` پایدار
دارد و فقط یک‌بار با base URL دامنه‌ای و methodهای کلی مجاز ثبت می‌شود. `port`
فقط override اختیاری برای پورت غیر استاندارد است؛ در حالت عادی پورت URL یا مقدار
پیش‌فرض protocol (`443` برای HTTPS و `80` برای HTTP) استفاده می‌شود. سپس service
به widgetهای مصرف‌کننده assign می‌شود. version، endpoint path و query parameter
از درخواست نسبی خود widget می‌آیند و در رجیستری به‌ازای هر API تکرار نمی‌شوند.

```text
widget HttpClient -> /api/:serviceKey/:version/:path
  -> same-origin dev/Nginx proxy
  -> /api/:microserviceKey/:version/:path
  -> metabase-control validates session/portal/service/method/path/KYC/host
  -> registered base URL + unchanged /api/:microserviceKey/:version/:path
  -> server retrieves encrypted Metapod token from session vault
  -> destination backend receives Authorization: Bearer <Metapod token>
```

Cookie، app JWT، gateway secret و browser forwarding headers به
upstream منتقل نمی‌شوند. فقط headerهای کاربردی allowlist‌شده عبور می‌کنند و
`Authorization` همیشه در BFF با token واقعی کاربر جایگزین می‌شود. backend مقصد
همچنان مسئول authorization نهایی عملیات مالی است.

Bearer واقعی مستقیماً از cookie خوانده نمی‌شود: BFF با cookieهای HttpOnly
`mb_session` و `mb_access`، session را در MongoDB bind می‌کند، token رمز‌شده
Metapod را از vault بازیابی می‌کند و سپس `Authorization: Bearer ...` را می‌سازد.
log فقط `scheme=Bearer` و `source=session-vault` را ثبت می‌کند و هرگز مقدار
Authorization، cookie یا token را نمایش نمی‌دهد.

Proxy سه خانواده response را در مرز BFF تشخیص می‌دهد: envelope داخلی بن سه،
قرارداد `responseCode/response/errorDetail` و قرارداد `success/data/error/code`.
پاسخ موفق بدون تغییر عبور می‌کند؛ business failure که upstream با HTTP 200
برگرداند به error response قابل‌مصرف frontend تبدیل می‌شود، اما `message` و
`code` آن مستقیماً از `errorDetail.message/exceptionCode` یا `error/code` upstream
می‌آید. `metabase-control` فقط وقتی هیچ پیام یا کد امنی از upstream نباشد
fallback خودش را تولید می‌کند. در سایر حالت‌ها هیچ کد ساختگی
`proxy_business_error` جایگزین کد backend نمی‌شود. همچنین
`details.upstream` شامل status، request ID و code/responseCode امن upstream است.
Portal Shell پیام امن همین envelope را برای درخواست widget به‌صورت Toast نمایش
می‌دهد و widget نیازی به error interceptor اختصاصی ندارد.

فراخوانی‌های Proxy با tagهای `api_call`، `proxy`، `upstream` و نام dependency
ثبت می‌شوند. log ساختاریافته شامل `requestId` و `traceId` محلی، request/trace ID
upstream، متد، مسیر، status، duration و code upstream است. headerها و body درخواست
و response خطا در محدوده اندازه مجاز پس از redaction ثبت می‌شوند؛ response موفق
فقط metadata اندازه دارد. password، token، cookie، OTP،
اطلاعات هویتی/بانکی و محتوای فایل هرگز در log یا span قرار نمی‌گیرند. `traceparent`
به backend مقصد propagate می‌شود و نتیجه هر API call روی span فعال OTEL attribute
و event دارد؛ بنابراین business failure با HTTP 200 نیز در Elastic قابل trace است.

مرورگر نمی‌تواند هویت widget فراخوان‌کننده را به‌صورت قابل اعتماد اثبات کند؛
بنابراین BFF بررسی می‌کند service به حداقل یک widget منتشرشده در همان portal assign شده باشد. این کنترل
سطح exposure پورتال را محدود می‌کند، اما مجوز کاربر برای عملیات کسب‌وکار فقط باید
از claim/scope توکن Metapod در backend مقصد نتیجه‌گیری شود.

## ۹. Object storage

```text
metabase-control -> Metadoc -> MinIO/S3
```

metabase-control فقط object key و public/proxy URL را می‌شناسد. bucket، storage credential، malware scanning و retention متعلق به Metadoc است. حذف artifact باید idempotent باشد و referenceهای صفحه قبل از حذف release پاک یا رد شوند.

## ۱۰. Data ownership

- MongoDB: source of truth control plane و preference تم هر user در هر portal؛
  تمام writerهای reference صفحه/ویجت و delete رقیب در transaction روی کلید مشترک
  `reference_coordination` می‌نویسند. state حذف ویجت و artifactهای لازم برای retry
  پیش از تماس خارج تراکنش با Metadoc پایدار می‌شوند؛ Redis در این invariant نقشی ندارد.
- Redis: cache/state موقت، نه source of truth؛
- Metapod: identity و authorization پورتال؛
- Metadoc: object lifecycle؛
- backendهای کسب‌وکار: authorization نهایی عملیات مالی.

Startup نباید business record بسازد. indexهای production با migration ایجاد می‌شوند و `autoIndex` خاموش است.

## ۱۱. Error boundary و observability

خطا باید منبع را قابل تشخیص کند بدون نشت secret:

| Layer                   | نمونه code                   | معنی                           |
| ----------------------- | ---------------------------- | ------------------------------ |
| بن سه validation/domain | `invalid_portal_project`     | درخواست قبل از upstream رد شده |
| Metapod integration     | `metapod_unavailable`        | failure در identity upstream   |
| Metadoc integration     | `object_storage_unavailable` | failure در object service      |
| Proxy upstream          | `proxy_upstream_failed`      | backend مقصد fail/timeout شده  |

هر log و response باید `requestId` داشته باشد. log نباید phone کامل، OTP، password، cookie، token یا upstream body حساس را ثبت کند.

## ۱۲. تصمیم‌های تکنولوژی

- Nx برای project graph، affected execution و enforce boundary؛
- Angular 22 standalone/zoneless/signal-first برای hostهای web/PWA؛
- NestJS 11 برای transport/DI/validation و composition ماژولار؛
- MongoDB برای document model نسخه‌پذیر portal/layout؛
- Redis برای coordination و cache توزیع‌شده؛
- Capacitor برای host موبایل با web codebase مشترک؛
- remote custom elements برای استقلال تیم و release widget.

Kafka و اتصال مستقیم Keycloak و اتصال مستقیم object storage جزو baseline فعلی نیستند. Elastic فقط backend مشاهده‌پذیری است: مرورگر telemetry را از مسیر RUM intake کنترل‌شده می‌فرستد و سرویس‌ها فقط به OpenTelemetry Collector با OTLP متصل می‌شوند؛ اتصال مستقیم domain code به Elasticsearch ممنوع است.

## ۱۳. تغییر معماری

هر تغییر معماری باید موارد زیر را مشخص کند:

1. invariant و مشکل واقعی؛
2. owner داده و trust boundary؛
3. contract و migration سازگار؛
4. failure/timeout/retry behavior؛
5. authorization و logging impact؛
6. test، rollout و rollback.

اگر تصمیم پایدار جدیدی اضافه شد، این سند، `AGENTS.md` و skill پروژه هم‌زمان به‌روزرسانی شوند.

### خروجی runtime ویجت

`widget-runtime:build-widget-runtime` خروجی مرورگر را در `dist/widget-runtime/`
می‌سازد؛ فایل ورودی و chunkهای content-hashed خروجی build هستند و وارد Git نمی‌شوند.
هر دو اپ این پوشه را با مسیر عمومی `/widget-runtime/` کپی می‌کنند. build و serve
باید به این target وابسته باشند تا یک checkout تازه نیز همین assetها را تولید کند.
منطق Teyf از `@teyf/angular/runtime` و `@teyf/angular/build` مصرف می‌شود؛ Host فقط
dependencyهای مشترک، namespaceها و سرو کردن خروجی را مدیریت می‌کند.

## سازمان‌دهی فایل‌ها و runtime مرورگر

فرانت‌اندها نیز مانند backend در هر feature پوشه‌های نقش‌دار دارند: `components/<name>`، `services`، `stores`، `types`، `utils`، `tokens`، `guards`، `interceptors`، `pipes`، `directives` و `constants`. قراردادهای type-only زیر `types` و مقدارهای runtime جدا هستند. helperهای عمومی error/CSRF/URL و directive کلیک backdrop در library مالک قرار دارند و از public API مصرف می‌شوند.

Portal Shell فقط CSR است؛ ورودی server، hydration و وابستگی‌های SSR حذف شده‌اند. تشخیص قابلیت واقعی مرورگر و channel بومی حفظ می‌شود. `RuntimeConfigService` مالک state است؛ دریافت HTTP در `RuntimeConfigApiService`، اعتبارسنجی و تشخیص context/channel در utilityها و tokenها در پوشهٔ مستقل قرار دارند. تنظیمات deployment پیش‌فرض داخلی ندارند؛ config لازم باید بارگذاری و معتبر باشد. host باید `CONTROL_CLIENT_RUNTIME` را صریحاً تأمین کند. تنظیمات ذخیره‌شدهٔ کاربر پیش از اعمال اعتبارسنجی می‌شوند؛ فونت قدیمی `vazirmatn` تنظیم معتبر `yekan-bakh` را بازنویسی نمی‌کند.

متغیرهای جدیداً الزامی برای عملیات: `METABASE_ENVIRONMENT` و `METABASE_ADMIN_HOST`؛ هنگام فعال بودن OTel، `OTEL_SERVICE_NAME` و `OTEL_SERVICE_VERSION` نیز باید تأمین شوند و collector با `OTEL_EXPORTER_OTLP_ENDPOINT` مشخص می‌شود. مسیرهای Metapod اکنون ثابت‌های قرارداد هستند و envهای مسیر خوانده نمی‌شوند؛ `METABASE_PROXY_REDIS_KEY` نیز مصرف نمی‌شود. فایل‌های env و env example در این بازآرایی تغییر نمی‌کنند.

پیش از درخواست domain-context، config معتبر deployment در state ثبت می‌شود تا interceptor بتواند زبان و channel را بخواند؛ این درخواست با `SKIP_PORTAL_CONTEXT` ارسال می‌شود تا نام پورتالِ هنوز resolve نشده را حمل نکند. تست bootstrap با interceptorهای واقعی این ترتیب را بررسی می‌کند.

Lint پروژه‌ها با target استنتاج‌شدهٔ `@nx/eslint/plugin` اجرا می‌شود؛ executor منسوخ حذف شده و `--max-warnings=0` برای همهٔ پروژه‌ها برقرار است. خروجی shared widget runtime دارای `package.json` با `type: module` است تا ابزار Node نیز همان قالب ESM مرورگر را تشخیص دهد.

## Portal communications

اعلان و پیام گفتگو از طریق mailbox پایدار MongoDB و اتصال مشترک SSE در Shell دریافت می‌شوند. طرف گفتگو عمومی است و می‌تواند بات، اپراتور یا سرویس داخلی باشد. فعال‌سازی میزبان با feature flag `communications` است؛ نوشتن پیام به MongoDB replica set و ایندکس‌های بررسی‌شده نیاز دارد. [معماری و قرارداد](communications.md) و [راه‌اندازی](../operations/communications.md).
