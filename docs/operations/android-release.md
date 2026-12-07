# ساخت نسخهٔ امضاشدهٔ Android بن سه

از ریشهٔ مخزن، روی میزبان دارای JDK و Android SDK سازگار با پروژه، `APP_PORTAL` و
`APP_SERVER_URL` را برای پورتال مقصد تنظیم کنید. نشانی HTTPS می‌تواند مسیر آغاز
پورتال را داشته باشد. نسخه و شناسهٔ ساخت هر پورتال در `capacitor.config.ts` است.
برای انتشار به‌روزرسانی، `versionCode` را نسبت به آخرین بستهٔ همان برنامه افزایش دهید.

چهار ورودی امضا را از محل امن کلید انتشار به محیط اجرای CI یا میزبان ساخت بدهید.

| متغیر                            | مقدار                         |
| -------------------------------- | ----------------------------- |
| `BON3_ANDROID_KEYSTORE`          | مسیر فایل keystore کلید آپلود |
| `BON3_ANDROID_KEY_ALIAS`         | نام کلید در keystore          |
| `BON3_ANDROID_KEYSTORE_PASSWORD` | گذرواژهٔ keystore             |
| `BON3_ANDROID_KEY_PASSWORD`      | گذرواژهٔ کلید                 |

```sh
pnpm run android:release
```

این فرمان خروجی وب را می‌سازد، Android را برای پورتال انتخابی sync می‌کند و دو بسته
با همان کلید می‌سازد. اگر خط لوله پیش‌تر خروجی وب همین نسخه را ساخته است،
`pnpm run android:release --skip-build` مرحلهٔ ساخت وب را رد می‌کند و sync را اجرا می‌کند.
ساخت انتشار به حالت بومی production نیاز دارد. مقادیر امضا فقط به فرایند ساخت
Android داده می‌شوند.

- APK قابل نصب در `android/app/build/outputs/apk/release/app-release.apk`.
- AAB قابل تحویل به استور در `android/app/build/outputs/bundle/release/app-release.aab`.

پیش از تحویل، امضا و اثرانگشت گواهی را با کلید آپلود ثبت‌شدهٔ همان پورتال تطبیق دهید.
`apksigner` در build-tools مربوط به Android SDK قرار دارد.

```sh
apksigner verify --verbose --print-certs android/app/build/outputs/apk/release/app-release.apk
jarsigner -verify android/app/build/outputs/bundle/release/app-release.aab
keytool -printcert -jarfile android/app/build/outputs/bundle/release/app-release.aab
```

برای توزیع، نسخه، شناسهٔ کامیت، اثرانگشت گواهی، SHA-256 بسته‌ها و نتیجهٔ نصب روی دستگاه
مقصد را همراه انتشار ثبت کنید. مالک انتشار کلید آپلود و تحویل بسته به استور را مدیریت می‌کند.

مراحل توقف عرضه و تحویل نسخهٔ اصلاحی به کاربرانِ به‌روزشده در [راهنمای بازیابی انتشار Android](android-release-recovery.md) آمده است.

## ساخت دستی در GitLab CI

در پروژهٔ عملیاتی GitLab، مالک انتشار از **Build → Pipelines → New pipeline** شاخهٔ پیش‌فرض
محافظت‌شده را انتخاب می‌کند. مقدار `project` باید `android-release` و مقدار
`android_portal` باید `bon3` یا `bon3-partner` باشد. job از SHA ثبت‌شدهٔ همان pipeline
یک checkout تازه می‌گیرد. خروجی این اجرا فقط APK، AAB و `SHA256SUMS` است. نام artifact
پورتال و SHA را دارد و کاربران دارای دسترسی Developer به بالا تا ۷ روز به آن دسترسی دارند.
توزیع در استور مرحله‌ای جداگانه است.

مالک CI یک runner محافظت‌شده و اختصاصی با tag برابر `bon3-android-signing` معرفی می‌کند.
روی runner باید نسخهٔ pnpm ثبت‌شده در مخزن، Node 26 یا Node 24.15 به بالا از شاخهٔ ۲۴، JDK ۲۱ و Android SDK با
build-tools پروژه نصب باشند. `apksigner`، `keytool` و `jarsigner` باید در `PATH` باشند.
runner باید به وابستگی‌های قفل‌شدهٔ pnpm و Gradle دسترسی داشته باشد.

برای هر پورتال، متغیرهای محافظت‌شده را به محیط `android-signing/bon3` یا
`android-signing/bon3-partner` محدود کنید. مقصد HTTPS در `APP_SERVER_URL`، اثرانگشت
SHA-256 گواهی آپلود ثبت‌شده در `BON3_ANDROID_CERT_SHA256` و نام کلید و دو گذرواژه
در متغیرهای جدول بالا قرار می‌گیرند. برای گذرواژه‌ها Masked را فعال کنید.
فایل keystore را به شکل Base64 تک‌خطی در متغیر Masked از **نوع File** با نام
`BON3_ANDROID_KEYSTORE_B64_FILE` و با expansion خاموش وارد کنید. job آن را در پوشهٔ موقت خصوصی باز می‌کند،
امضای APK و AAB را بررسی می‌کند و پیش از تحویل artifact پوشهٔ کلید را پاک می‌کند.

مخزن سورس روی GitHub است. اجرای این job به پروژهٔ GitLab متصل به همان کامیت،
runner و کلید مقصد وابسته است. برای پذیرش عملیاتی، شناسهٔ pipeline، SHA، اثرانگشت
و نتیجهٔ نصب APK روی دستگاه مقصد را ثبت کنید.

## شواهد محلی ۷ دسامبر ۲۰۲۶

فرمان‌های job بر پایهٔ سورس `62670c9` با Node 26.1.0، pnpm 12.9.1، JDK 21 و
Android build-tools 36.0.0 اجرا شدند. وابستگی‌های نصب‌شده و کش Gradle از قبل
روی میزبان بودند. ساخت وب و ساخت و امضای APK و AAB هر دو پورتال با کلیدهای
آزمایشی گذشت. در بسته‌ها شناسه‌های `com.bon3.portal` و `com.bon3.partner` و
حالت production تأیید شدند. اثرانگشت و SHA-256 خروجی‌ها تطبیق داشت.

ارزیابی محلی قواعد YAML در ۷۲۰ ترکیب ورودی و وضعیت شاخه، انتخاب job امضا و حفظ
رفتار jobهای image و GitOps را تأیید کرد. در آزمایش فرمان تحویل، تغییر SHA،
گواهی نادرست، APK نامعتبر و افزودن یک ورودی بدون امضا به AAB هرکدام مانع
ساخت artifact تحویلی شدند. شناسهٔ اجرای GitLab و پذیرش روی گوشی مقصد را تیم
انتشار پس از اجرای job با تنظیمات و کلید واقعی ثبت می‌کند.

پس از دو اصلاح موبایل، همین job از checkout تمیز `ac65c40` برای هر دو پورتال
روی میزبان محلی دوباره اجرا شد. هر دو بار ساخت Angular و Gradle، امضای APK و AAB،
تطبیق اثرانگشت گواهی و `SHA256SUMS` گذشت. شناسهٔ پورتال و خاموش‌بودن حالت
توسعه در هر چهار بسته بررسی شد. کلیدهای این اجرا آزمایشی بودند.
