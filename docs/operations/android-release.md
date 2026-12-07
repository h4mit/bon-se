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
