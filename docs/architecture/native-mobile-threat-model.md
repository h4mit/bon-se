# مدل تهدید و گیت انتشار موبایل (MOB-06)

این سند تصمیم فنی انتشار اول Bon3 و Bon3 Partner را ثبت می‌کند. تأیید امنیت،
شبکه، عملیات و پذیرش روی دستگاه واقعی باید برای artifact امضاشده ثبت شود.

## دارایی‌ها و مرزهای اعتماد

- باینری امضاشده، WebView و پلاگین‌های بومی روی دستگاه کاربر اجرا می‌شوند. دستگاه
  و همهٔ مقادیر اعلام‌شده از آن ورودی غیرقابل‌اعتماد BFF هستند.
- `APP_SERVER_URL` هنگام build اجباری است و فقط URL مطلق HTTPS را می‌پذیرد.
  در پیکربندی Android، origin مجاز bridge از مسیر شروع `appStartPath` جدا می‌شود.
  WebView از همان origin، Shell و `/api` را باز می‌کند. حالت توسعه فقط debugging
  را تغییر می‌دهد. Shell محلی و مسیر API با origin متفاوت طرح جداگانهٔ MOB-05/C است.
- APISIX/لبهٔ استقرار و BFF مرز اجرای سیاست هستند. کلید امضا و اطلاعات نشست نباید
  وارد bundle یا telemetry، دادهٔ تشخیصی موبایل و گزارش پذیرش شوند. BFF tokenهای
  Keycloak را نگه می‌دارد و WebView از cookie نشست HttpOnly و CSRF استفاده می‌کند.
- ویجت منتشرشده داخل همان document اجرا می‌شود. SRI، CSP و API نسخه‌دار میزبان
  تمامیت bytes و قرارداد دسترسی را کنترل می‌کنند. انتشار ویجت معادل انتشار کد
  WebView دارای نشست و bridge است و به اعتماد به ناشر، review و آزمون نیاز دارد.

شواهد پیاده‌سازی: [تنظیمات Capacitor](../../capacitor.config.ts)،
[تفکیک origin در Android](../../tools/mobile/configure-android-origin.mjs)،
[interceptor هم‌مبدأ](../../libs/platform/core/src/lib/api/interceptors/bon3-control.interceptor.ts)،
[تنظیمات cookie](../../apps/bon3-control/src/app/auth/session/service/auth-cookie.service.ts)،
[بارگذار با SRI](../../libs/platform/widget-runtime/src/lib/loader/services/script-loader.service.ts).

## تهدیدها و تصمیم انتشار اول

| تهدید                                                       | کنترل و شرط انتشار                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| اعتماد به نوع کانال اعلام‌شده                               | `android`، `ios`، `web` و `pwa` برای BFF برچسب کانال‌اند. guard باید کنترل دامنهٔ پورتال را برای هر چهار کانال اجرا کند. edge باید Host معتبر را حفظ و headerهای اعلام‌کنندهٔ اعتماد gateway را حذف کند. هیچ مجوز، استثنای CSRF، KYC یا استثنای دامنه از برچسب Native حاصل نمی‌شود. دامنه و کانال مجاز هر پورتال، همراه با نشست و مجوز route/عملیات، جداگانه بررسی شوند.                              |
| اجرای محتوای خارجی یا ویجت تغییرکرده                        | origin وب مستند برنامه را در artifact بررسی کنید. navigation خارج از origin باید خارج WebView دارای bridge انجام شود یا مسدود بماند. نبود wildcard در `allowNavigation`، رد یا بازشدن خارجی صفحات، SRI و CSP واقعی و فقدان fallback برای ویجت ردشده باید روی release تأیید شوند. کد اجراشده در realm میزبان به‌عنوان کد مورداعتماد review می‌شود.                                                     |
| قطع زنجیرهٔ TLS، گواهی نادرست، inspection یا captive portal | Android از trust store سیستمی و تنظیم منع cleartext استفاده می‌کند. WKWebView و URLSession از trust پیش‌فرض سیستم و ATS استفاده می‌کنند. فقط گواهی با نام میزبان و chain معتبر پذیرفته شود. خطای TLS نمایش محلی دارد و با ادامهٔ اجباری یا HTTP بازیابی نمی‌شود.                                                                                                                                      |
| دسترسی به credential بومی یا state ویجت                     | ورود بیومتریک opt-in با مجموعهٔ بیومتریک فعلی، بررسی credential و نشست همان پورتال فعال می‌شود. بازیابی credential در لایهٔ میزبان می‌ماند و OTP ادامه دارد. storage فقط با release و scope تأییدشدهٔ میزبان، تنظیمات Android Keystore و iOS Keychain و بدون fallback وب قابل استفاده است. روی دستگاه دست‌کاری‌شده یا هنگام اجرای کد ناامن در realm میزبان این کنترل‌ها تضمین جداسازی ایجاد نمی‌کنند. |
| Debugger، Web Inspector و دستکاری باینری                    | برای انتشار `APP_DEVELOPMENT_MODE=false` یا غایب، WebView debugging خاموش و تشخیص بومی debugger فعال است. این کنترل محلی برای کاهش ریسک است. مجوز درخواست سمت BFF به نتیجهٔ آن وابسته نیست. سازگاری و پذیرش Store، مخصوصاً بررسی iOS، باید با همان artifact بررسی شود.                                                                                                                                |
| سرقت یا استفادهٔ مجدد از نشست                               | نشست سمت BFF اعتبارسنجی، چرخش و ابطال می‌شود. نشست فعلی به کلید نصب وصل نیست و بسته‌بندی Native یا بیومتریک معادل binding رمزنگاری‌شده نیست. اولویت انتشار، رد دسترسی غیراستاندارد با domain/session/CSRF است. مجوز native-only یا نیاز به مقاومت در برابر بازپخش نشست به طراحی و پذیرش binding وابسته است.                                                                                           |

شواهد: [guard کانال و دامنه](../../apps/bon3-control/src/app/portal/common/guard/portal-resolver.guard.ts)،
[سیاست دامنه](../../apps/bon3-control/src/app/portal/catalog/service/portal-access.service.ts)،
[اعتماد Android](../../android/app/src/main/res/xml/network_security_config.xml)،
[biometric adapter](../../libs/platform/shell/src/lib/portal-auth/services/portal-biometric-native.adapter.ts)،
[ذخیره‌سازی ویجت](widget-secure-storage.md)، [سرویس نشست](../../apps/bon3-control/src/app/auth/session/service/portal-session.service.ts).

### Certificate pinning

پیشنهاد فنی L1، زنجیرهٔ معتبر CA سیستمی همراه با hostname validation و بدون pin
اختصاصی است. مالک شبکه باید TLS واقعی را برای دامنه‌های هر flavor، مسیرهای
گوناگون اتصال و نسخه‌های پشتیبانی‌شدهٔ سیستم‌عامل تأیید کند و مالک امنیت این
تصمیم را امضا کند. pin اختصاصی در صورت نیاز مصوب، به inventory دقیق endpointها
و پوشش همهٔ مسیرهای WebView و probe، pinهای SPKI فعال و پشتیبان، کنترل مالکیت
کلید، چرخهٔ rotation و تمرین rollback نیاز دارد. fallback در شکست pin مجاز نیست.
[راهنمای Android دربارهٔ pinning](https://developer.android.com/privacy-and-security/security-ssl#Pinning).

### اثبات دستگاه و اتصال نشست

پیشنهاد L1 پذیرش هر پلتفرم با همان سیاست درخواست وب و پذیرش صریح ریسک نشست بدون
اتصال به دستگاه است. اگر شرط محصول «فقط اپ معتبر» باشد، انتشار آن privilege به
attestation و اثبات مالکیت کلید نصب وابسته می‌شود. ارزیابی Apple App Attest و
Google Play Integrity باید با مسیر توزیع واقعی هر flavor و دستگاه‌های پشتیبانی‌شده
انجام شود. Play Integrity به‌تنهایی binding کلید نشست ایجاد نمی‌کند.

طرح قابل‌پذیرش به challenge کوتاه‌عمر و یک‌بارمصرف، بررسی امضا/شناسهٔ اپ و محیط
روی سرور، اتصال اثبات و کلید نصب به نشست، پورتال و عملیات مورد تأیید، و ابطال در
logout/reinstall/re-enrollment نیاز دارد. fail-closed برای مجوز native-only هنگام
رد proof، دسترس‌نبودن provider یا نبود پشتیبانی دستگاه و سیاست بازیابی کاربر باید
پیش از rollout تأیید شود. cookieها، credentialها و شناسه‌های پایدار دستگاه در
proof یا logs قرار نمی‌گیرند. [Apple App Attest](https://developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server)،
[Google Play Integrity](https://developer.android.com/google/play/integrity/standard).

## گیت ثبت شواهد

| مالک               | شرط پاس                                                                                                                                                                                                 | وضعیت تا تأیید بیرون از مخزن                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| اطلس / عملیات      | domain و channel guard در مسیر واقعی edge→BFF، رد دامنهٔ اشتباه برای همهٔ کانال‌های WebView، احراز نشست، CSRF و KYC، و strip/inject هدرهای gateway را با درخواست‌های پذیرش مصوب تأیید کنید.             | نیازمند stage/production همسان و گزارش عملیات       |
| شبکه               | زنجیرهٔ کامل HTTPS و نام میزبان هر flavor، TLS نامعتبر بدون ادامهٔ ارتباط و بازیابی پس از اصلاح، روی اینترنت مستقیم و Hotspot. مالک و محل خاتمهٔ TLS ثبت شود.                                           | نیازمند تست شبکه و دستگاه، مستقل از صفحهٔ خطای محلی |
| مدار / QA          | APK/AAB و باینری iOS امضاشده، Web Inspector و debugger در release، navigation، محتوا و SRI، retry بازیابی، حالت‌های قطع شبکه و اختلال bootstrap در [MOB-05/A](../operations/native-mobile-recovery.md). | نیازمند ماتریس فیزیکی Android/iOS و هر flavor       |
| مدار / QA          | تأیید biometric opt-in، لغو prompt، تغییر enrollment، logout/تعویض کاربر، OTP و جداسازی state بدون storage جایگزین.                                                                                     | MOB-07/08 تا دستگاه و تأیید امنیت باز است           |
| مالک امنیت و محصول | تأیید تصمیم بدون pin اختصاصی و بدون native-only entitlement یا device binding برای L1. شرط متفاوت باید با طراحی مصوب و gate مستقل پوشش داده شود.                                                        | امضای نهایی و پذیرش ریسک در مخزن موجود نیست         |

گزارش پذیرش باید نسخهٔ Android/iOS و WebView، نام flavor، نسخه و شناسهٔ artifact،
دامنه، نوع شبکه، سناریو، نتیجه و مسئول تأیید را ثبت کند. دادهٔ آزمون ساختگی باشد و
shared secret، کوکی، credential، شماره تماس، اطلاعات بیومتریک، پاسخ خام BFF و کلید
TLS در آن ذخیره نشود. بررسی source یا unit test جای شاهد دستگاه را نمی‌گیرد.
