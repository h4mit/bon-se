# بن سه بانک

«بن سه بانک» پورتال نمونهٔ بانکداری خرد با شعار «سرعت، پایداری، یکپارچگی» است. Portal Shell بن سه ویجت‌ها را از روی فهرست انتشارشان بارگیری می‌کند. سرویس محلی Node.js حساب، کارت و تراکنش آزمایشی هر کاربر را در SQLite نگه می‌دارد. دمو برای کار با داده‌های ساختگی روی همین دستگاه طراحی شده است.

دو تجربهٔ دیگر این دمو را می‌توانید کنار هم ببینید. [راهنمای پورتال‌های نئوبانک و باشگاه اونیکس](neo-onyx-demo.md)

## اجرای مستقل ویجت‌ها

پس از نصب وابستگی‌های ریشه و پوشهٔ `widgets`، از ریشهٔ مخزن `npm --prefix widgets run dev` را اجرا کنید. در [کتابخانهٔ محلی ویجت‌ها](http://widgets.localhost:4330/) روی نام هر ویجت بزنید تا پیش‌نمایش تعاملی، فناوری و فایل منبع آن را ببینید. باز کردن یک ویجت فقط بستهٔ همان ویجت را می‌سازد. حساب‌ها محیط اجرای مشترک Angular را هم بارگیری می‌کند.

برای اجرای هر ویجت در فرایند جدا، کلید آن را به دستور اضافه کنید. برای مثال، این سه دستور را در سه ترمینال اجرا کنید.

```sh
npm --prefix widgets run dev -- accounts
npm --prefix widgets run dev -- activity
npm --prefix widgets run dev -- spending
```

| فناوری                   | ویجت و نشانی اجرای تک‌ویجتی                                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Angular                  | [حساب‌ها](http://accounts.localhost:4341/)                                                                                                                                                                                                 |
| React                    | [تراکنش‌ها](http://activity.localhost:4342/)، [پروفایل](http://profile.localhost:4345/)، [پاکت‌ها](http://pockets.localhost:4347/)، [عضویت اونیکس](http://membership.localhost:4348/)، [امتیازهای ویژه](http://privileges.localhost:4349/) |
| Vue                      | [تحلیل هزینه‌ها](http://spending.localhost:4343/)، [کارت‌ها](http://cards.localhost:4344/)، [نبض هفته](http://pulse.localhost:4346/)                                                                                                       |
| JavaScript Web Component | [ورود و ثبت‌نام](http://auth.localhost:4340/)                                                                                                                                                                                              |

تغییر سورس ویجت را ذخیره و مرورگر را تازه‌سازی کنید. برای ساخت فایل انتشار یک ویجت، مثلاً `npm --prefix widgets run build:widget -- activity` را اجرا کنید. خروجی در `dist/widget-preview/activity.js` قرار می‌گیرد. پورت هر فرایند با `WIDGET_PREVIEW_PORT` قابل تنظیم است.

هر فرایند داده‌های بانکی نمونه و ثبت‌نام‌های خودش را در SQLite حافظه‌ای نگه می‌دارد. با توقف آن، داده‌های همان فرایند بازنشانی می‌شوند. برای ورود با کاربر از پیش تعیین‌شده در پیش‌نمایش، `WIDGET_PREVIEW_PHONE` و `WIDGET_PREVIEW_PASSWORD_FILE` را هنگام اجرا تنظیم کنید.

## اجرای پورتال

دستورها را از ریشهٔ مخزن اجرا کنید. برای نمونه می‌توانید از Node.js 26 و نسخهٔ `pnpm` ثبت‌شده در `package.json` ریشه استفاده کنید. گام اول ابزارهای مشترک پروژه را نصب می‌کند و گام دوم کتابخانه‌های React و Vue را از روی قفل وابستگی‌های دمو نصب می‌کند.

```sh
pnpm install --frozen-lockfile
npm ci --prefix widgets --ignore-scripts
npm --prefix widgets run build
npm --prefix widgets run start
```

پس از نمایش نشانی در ترمینال، [پورتال فارسی](http://bank.localhost:4327/bon3-bank/fa/dashboard) یا [پورتال انگلیسی](http://bank.localhost:4327/bon3-bank/en/dashboard) را باز کنید. اگر پورت ۴۳۲۷ در حال استفاده است، سرور را با `BANK_DEMO_PORT=4328 npm --prefix widgets run start` اجرا کنید و نشانی جدید ترمینال را باز کنید.

۱. در صفحهٔ ورود، «ثبت‌نام» را بزنید. نام نمایشی، یک شمارهٔ آزمایشی ۱۱ رقمی با پیش‌شمارهٔ ۰۹ و یک رمز آزمایشی ۸ تا ۱۲۸ نویسه‌ای وارد کنید. دکمهٔ چشم کنار هر فیلد رمز، متن همان فیلد را نشان می‌دهد.

۲. با «ساخت حساب و ورود»، داشبورد حساب تازه باز می‌شود. برای این کاربر دو حساب، دو کارت و هشت تراکنش ریالی ایجاد شده است. در «گردش حساب» واژهٔ «مترو» را جست‌وجو کنید، سپس در «کارت‌های من» یک کارت را موقتاً مسدود کنید و صفحه را دوباره باز کنید تا وضعیت ذخیره‌شده را ببینید.

۳. برای خروج، از «حساب کاربری» گزینهٔ «خروج از حساب» را بزنید. با همان شماره و رمز دوباره وارد شوید. برای مقایسهٔ دو مشتری، با یک شمارهٔ آزمایشی دیگر در پنجرهٔ خصوصی ثبت‌نام کنید.

فایل پیش‌فرض داده‌ها `tmp/bon3-bank/demo.sqlite` است. برای شروع یک دمو با داده‌های تازه و حفظ حساب‌های قبلی، سرویس را با مسیر یک فایل جدید در `BANK_DEMO_DB` اجرا کنید.

## ویجت‌ها

| ویجت             | پیاده‌سازی                    | کاری که می‌توان انجام داد                                            |
| ---------------- | ----------------------------- | -------------------------------------------------------------------- |
| ورود و ثبت‌نام   | Web Component، `widgets/auth` | ساخت حساب، نمایش و پنهان‌کردن رمز و ورود در مرورگر یا WebView برنامه |
| حساب‌ها و موجودی | Angular، `widgets/accounts`   | دیدن مجموع موجودی، انتخاب یک حساب و پنهان‌کردن مبلغ                  |
| گردش حساب        | React، `widgets/activity`     | جست‌وجوی عنوان یا دستهٔ تراکنش و فیلتر واریز یا برداشت               |
| الگوی هزینه‌ها   | Vue، `widgets/spending`       | مقایسهٔ مبلغ و سهم هر دسته از کل برداشت‌های ثبت‌شده                  |
| کارت‌های من      | Vue، `widgets/cards`          | انتخاب کارت، دیدن چهار رقم آخر و مسدودسازی یا فعال‌سازی همان کارت    |
| حساب کاربری      | React، `widgets/profile`      | دیدن نام و شمارهٔ پوشیده‌شدهٔ مشتری و خروج از نشست                   |

تعریف صفحه‌ها و منو در [فهرست پورتال](../../widgets/demo/portals.mjs) و داده‌های اولیهٔ مشتری در [سرویس دفتر حساب](../../mocks/ledger.mjs) قرار دارد. درخواست‌های محتوای بانکی از `widgetHost.request` به سرویس نسخهٔ ۱ با کلید `bon3-bank-demo` می‌رسند.

فهرست تراکنش‌ها و کنترل وضعیت کارت از کارهای روزمره‌ای الگو گرفته‌اند که Starling در راهنمای بانکداری دیجیتال خود شرح می‌دهد. نمایش مبلغ و سهم دسته‌های هزینه نیز از روش مقایسهٔ هزینه‌ها در Monzo Trends الهام گرفته است. [راهنمای Starling](https://www.starlingbank.com/resources/personal/how-to-master-your-starling-account/) · [راهنمای Monzo Trends](https://monzo.com/ie/help/managing-money/help-trends)

## آزمون

پس از نصب وابستگی‌ها، آزمون سرویس SQLite و فیلدهای فرم را اجرا کنید. برای آزمون سرتاسری، خروجی مرحلهٔ ساخت و مرورگر Chromium متعلق به نسخهٔ Playwright پروژه لازم است.

```sh
npm --prefix widgets run test
pnpm exec playwright install chromium
npm --prefix widgets run test:e2e
```

آزمون سرتاسری سرورش را روی پورتی آزاد و با پایگاه دادهٔ موقت اجرا می‌کند. ثبت‌نام، جداسازی داده‌های دو کاربر، جست‌وجوی تراکنش، تغییر وضعیت کارت، خروج و ورود مجدد را در Chromium می‌سنجد. برای ذخیرهٔ تصاویر دسکتاپ و نمای موبایل، `BANK_DEMO_SCREENSHOTS="$PWD/tmp/bon3-bank/screens" npm --prefix widgets run test:e2e` را اجرا کنید.

## اندروید با HTTPS محلی

برنامهٔ Capacitor همان فرم را در WebView باز می‌کند. برای اتصال شبیه‌ساز به سرور رایانه، از Android SDK، یک دستگاه مجازی روشن و یک گواهی آزمایشی با `subjectAltName=IP:127.0.0.1` استفاده کنید. آدرس‌های گواهی و کلید زیر را با مسیر فایل‌های PEM محلی جایگزین کنید. سرور HTTPS را در ترمینال اول روی پورتی جداگانه اجرا کنید.

```sh
BANK_DEMO_HOST=127.0.0.1 BANK_DEMO_PORT=4328 \
BANK_DEMO_CERT=/path/to/server-cert.pem BANK_DEMO_KEY=/path/to/server-key.pem \
npm --prefix widgets run start
```

در نسخهٔ QA از نوع debug، گواهی عمومی CA آزمایشی را در `android/app/src/debug/res/raw/bank_demo_ca.pem` قرار دهید. در `android/app/src/debug/res/xml/network_security_config.xml` اعتماد این گواهی را به مقصد همین دمو محدود کنید. [راهنمای تنظیم اعتماد به CA در اندروید](https://developer.android.com/privacy-and-security/security-config)

```xml
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors><certificates src="system" /></trust-anchors>
    </base-config>
    <domain-config cleartextTrafficPermitted="false">
        <domain>127.0.0.1</domain>
        <trust-anchors><certificates src="@raw/bank_demo_ca" /></trust-anchors>
    </domain-config>
</network-security-config>
```

در ترمینال دوم، از ریشهٔ پروژه مقصد QA را هنگام همگام‌سازی تنظیم کنید. اگر چند دستگاه متصل‌اند، `ANDROID_SERIAL` را روی شناسهٔ شبیه‌ساز انتخابی بگذارید. فایل APK دیباگ روی آن شبیه‌ساز نصب می‌شود.

```sh
adb reverse tcp:4328 tcp:4328
APP_PORTAL=bon3 APP_DEVELOPMENT_MODE=true \
APP_SERVER_URL=https://127.0.0.1:4328/bon3-bank/fa/dashboard \
pnpm run android:sync
node tools/mobile/build-android.mjs --skip-sync assembleDebug
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.bon3.portal/.MainActivity
```

در شبیه‌ساز، «ثبت‌نام» را باز کنید، حساب آزمایشی بسازید و پس از خروج، ورود مجدد را امتحان کنید. کد `B3-TLS` به خطای اعتبارسنجی گواهی اشاره می‌کند. نام IP داخل گواهی و CA بستهٔ debug را بررسی کنید. [راهنمای خطاهای اتصال برنامه](../operations/native-mobile-recovery.md)

## ویجت هویت برای پورتال مدیریت‌شده

پورتال محلی از فرم ورود و سرویس SQLite دمو استفاده می‌کند. برای ساخت ویجت مجزای احراز هویت با قرارداد Portal Shell و قالب Angular Widget Kit، دستور زیر را اجرا کنید.

```sh
npm --prefix widgets run build:managed-auth
```

خروجی در `dist/bon3-bank/managed-auth/` شامل بسته‌های فارسی و انگلیسی `bon3-bank-identity-1.0.0` و فایل `bon3-bank-identity-1.0.0.release.json` است. برای استفاده در پورتال مقصد، انتشار را در پنل کنترل ثبت کنید و به‌عنوان ویجت احراز هویت آن پورتال انتخاب کنید. تنظیمات هویت و سرویس ورود را در همان پورتال انجام دهید. [راهنمای قالب Angular و قرارداد نشست](angular-routing-template.md)
