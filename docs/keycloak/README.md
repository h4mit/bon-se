# هویت کاربران پورتال با Keycloak

در هر سه محیط، فرم پورتال `username` و `password` را به BFF می‌فرستد. افزونهٔ Bon3 در realm پس از تأیید کد پیامکی پنج‌رقمی نشست Keycloak را ایجاد می‌کند. BFF توکن‌ها را رمزگذاری می‌کند. مرورگر پروفایل را جداگانه از `GET /api/auth/portal/me` می‌خواند. پنل مدیریت از کاربران داخلی MongoDB استفاده می‌کند. [قرارداد پورتال](../auth/authentication-authorization.md)

## توسعه

`npm run dev` ایمیج [افزونه](../../tools/keycloak/Dockerfile) را می‌سازد، realm به نام `portal` را وارد می‌کند و Keycloak را روی `http://127.0.0.1:4800` بالا می‌آورد. کلاینت محرمانه از تنظیمات همین کپی ساخته می‌شود. راه‌اندازی اولیه حساب کاربر پورتال ایجاد نمی‌کند. برای مدیریت محلی از نام `admin` و `KC_BOOTSTRAP_ADMIN_PASSWORD` پروفایل محلی استفاده کنید.

Keycloak واردکردن realm موجود را در شروع بعدی رد می‌کند. تغییر کلید کلاینت یا فهرست پروژه‌ها در پروفایل را روی realm موجود هم اعمال کنید. [واردکردن realm در Keycloak](https://www.keycloak.org/server/importExport)

## قالب ارسال پیامک

ارسال‌کننده در فرایند Keycloak اجرا می‌شود. `BON3_SMS_URL` نشانی HTTPS درگاه و `BON3_SMS_TOKEN` توکن سرویس است. در توسعه می‌توانید این دو متغیر را خالی بگذارید. تا زمان اتصال درگاه، مرحلهٔ ارسال چالش واقعی خطای عدم دسترسی می‌دهد.

```http
POST /configured-sms-endpoint
Authorization: Bearer <service-token>
Content-Type: application/json

{"phone":"<recipient>","code":"<five-digit-code>"}
```

درگاه پس از پذیرفتن ارسال، پاسخ موفق HTTP بدهد. تبدیل این درخواست به قالب اپراتور پیامکی و انتخاب الگوی متن در درگاه انجام می‌شود. کد، شماره و توکن را در access log ثبت نکنید.

## تنظیم BFF در development، stage و production

| متغیر                                                        | مقدار                                                                            |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `KEYCLOAK_ISSUER_URL`                                        | URL کامل realm، مانند `https://id.example/realms/portal`                         |
| `KEYCLOAK_CLIENT_ID` و `KEYCLOAK_CLIENT_SECRET`              | شناسه و secret کلاینت محرمانهٔ BFF در همان realm                                 |
| `KEYCLOAK_AUTH_TIMEOUT_MS`                                   | مهلت درخواست BFF به ارائه‌دهنده به میلی‌ثانیه                                    |
| `BON3_KEYCLOAK_PROJECT_MAP`                                  | نگاشت اختیاری JSON از شناسهٔ پورتال به پروژهٔ مجاز realm                         |
| `METATI_BASE_URL`                                            | آدرس کامل ثبت‌نام سرویس همکار در صورت استفاده از جریان والد و فرزند              |
| `S3_ENDPOINT`، `S3_REGION`، `S3_BUCKET`                      | endpoint، region و نام bucket خصوصی؛ در stage و production از HTTPS استفاده کنید |
| `S3_ACCESS_KEY_ID` و `S3_SECRET_ACCESS_KEY`                  | کلید دسترسی محدود به bucket برای فرایند BFF                                      |
| `S3_TIMEOUT_MS`، `S3_MAX_READ_BYTES` و `S3_MAX_UPLOAD_BYTES` | مهلت درخواست و سقف خواندن و بارگذاری فایل                                        |

تنظیمات عملیاتی `METAPOD_*`، `BON3_METAPOD_PROJECT_MAP` و `METADOC_*` را با مقادیر بالا جایگزین کنید. ابزار کپی فایل‌ها برای خواندن منبع قدیمی به تنظیمات Metadoc نیاز دارد. [انتقال فایل‌ها](../metadoc/README.md)

## استقرار و انتقال کاربران

1. ایمیج افزونه را با `docker build -t bon3-keycloak:26.8.2 tools/keycloak` بسازید یا JAR همین نسخه را به پوشهٔ `providers` در نصب Keycloak 26.8.2 اضافه کنید. برای stage و production از حالت `start`، دیتابیس پایدار Keycloak، hostname و گواهی معتبر استفاده کنید. [استقرار Keycloak](https://www.keycloak.org/server/containers)
2. تنظیمات [realm توسعه](../../tools/keycloak/realm/portal-realm.json) را در realm مقصد بازبینی کنید. کلاینت BFF محرمانه است. مقدار `bon3.portal` را `true` و `bon3.projects` را فهرست پروژه‌های مجاز قرار دهید. مجوز ثبت‌نام، بازیابی رمز و بازیابی نام کاربری را با فهرست‌های `bon3.registration-projects`، `bon3.recovery-projects` و `bon3.rename-projects` برای هر پروژه کنترل کنید. جریان‌های standard، implicit، direct access و service accounts برای این client خاموش باشند. تنظیمات SMS را فقط به Keycloak بدهید.
3. عضویت پروژه، شمارهٔ تأییدشده، KYC و مجوزها را از منبع مورد اعتماد انتقال دهید. برای کاربران قبلی، subject قدیمی را در ویژگی فقط‌مدیریتی `bon3.legacy_subject` نگه دارید تا سوابق، تم و صندوق پیام به شناسهٔ داخلی قبلی وصل شوند. اگر hash یا federation رمز قابل انتقال نیست، پیش از جابه‌جایی بازیابی امن حساب‌ها را هماهنگ کنید.
4. سرویس‌هایی که از پراکسی توکن کاربر دریافت می‌کنند باید issuer، کلیدهای realm و audience مورد انتظار خود را اعتبارسنجی کنند. انتساب پروژه و نقش‌ها را برای هر سرویس و پورتال با حساب آزمایشی بررسی کنید.
5. فایل‌ها را پیش از تغییر ترافیک در S3 کپی و checksum آن‌ها را تأیید کنید. روی پورتال آزمایشی ورود، بازیابی، refresh/logout، مجوزها، اتصال پروفایل به همان کاربر و خواندن فایل‌های قبلی را بررسی کنید. نشست‌های ارائه‌دهندهٔ قبلی به ورود دوباره نیاز دارند. برای بازگشت، نوشتن را متوقف کنید، داده‌های تازه را تطبیق دهید و نسخه و تنظیمات قبلی را با هم بازگردانید.
