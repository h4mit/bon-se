# Authentication and authorization

این سند مرجع فنی احراز هویت و مجوزدهی برای سه بخش زیر است:

- `bon3-control`: BFF و enforcement point اصلی
- `portal-shell`: پورتال کاربران نهایی
- `bon3-control-portal`: پنل مدیریت و طراحی پورتال‌ها

آخرین قرارداد مبنا، collection نهایی Metapod با مسیرهای
`/api/metapod/v1/auth/*`، `/api/metapod/v1/metati/*` و endpointهای `/me` است.

## ورود bon3-control-portal

Control Portal از Metapod، Keycloak، OTP، registration یا password reset
استفاده نمی‌کند. ورود آن یک API داخلی مجزا است:

```text
POST /api/auth/control/login  { "phone", "password" }
GET  /api/auth/control/me
PUT  /api/auth/control/password
POST /api/auth/logout
```

کاربران در collection مستقل `control_users` در MongoDB ذخیره می‌شوند. این
collection از userهای Portal Shell و Metapod جداست و شامل phone، hash رمز، role،
وضعیت فعال، الزام تغییر رمز و زمان آخرین ورود است. password خام ذخیره نمی‌شود.

Super Admin اولیه فقط با API/UI یک‌بارمصرف داخلی ساخته می‌شود و هیچ credential
یا bootstrap secretای در env برنامه قرار نمی‌گیرد:

```bash
GET  /api/auth/control/setup
POST /api/auth/control/setup { "phone", "password" }
```

سرویس فقط وقتی collection کاملاً خالی است موفق می‌شود و سپس fail-closed است؛
چیزی را overwrite نمی‌کند. تغییر رمز در اولین ورود اجباری است. Super Admin از
صفحه کاربران نقش‌های `admin`، `editor` و `viewer` را
می‌سازد. Admin فقط فهرست کاربران را می‌بیند و فقط Super Admin مجوز ایجاد، تغییر
نقش، reset password و فعال/غیرفعال‌کردن دارد. حذف منطقی به‌صورت inactive انجام
می‌شود تا trail مدیریتی حفظ شود.

claim داخلی Control Portal علاوه بر phone، شناسه پایدار و غیرحساس رکورد
`control_users` را در `subject` دارد. backend این claim را در هر درخواست مدیریتی
از دیتابیس تازه می‌کند و primitive ثبت عملیات فقط همین subject معتبر را به‌عنوان
actor ذخیره می‌کند؛ phone، token، cookie و payload عملیات داخل audit قرار نمی‌گیرند.
به همین دلیل tokenهای Control که پیش از اضافه‌شدن `subject` صادر شده‌اند نیز در
مسیرهای `/admin/*` به logout اجباری نیاز ندارند؛ guard پیش از use case، claims
authoritative شامل `subject` را از رکورد جاری کاربر جایگزین می‌کند.

`BON3_CONTROL_ALLOWED_IPS` نیز دسترسی به
`/api/auth/control/*`، `/api/admin/*` و `/api/docs/*` را به شبکه
داخلی محدود می‌کند.

## معماری Portal Shell

```text
Browser / PWA / Native WebView
              |
              | فقط bon3-control
              v
      bon3-control (BFF)
              |
              | فقط API عمومی Metapod
              v
            APISIX
              |
              v
           Metapod
```

- frontendها و widgetها نباید مستقیم Metapod، Keycloak یا PostgreSQL متعلق به
  Metapod را فراخوانی کنند.
- بن سه هیچ client credential یا اتصال مستقیم Keycloak ندارد.
- APISIX context مبدأ و مقصد را تعیین می‌کند؛ `portal` یا `audience` به body
  login اضافه نمی‌شود.
- access token و refresh token واقعی Metapod هرگز به Browser برگردانده
  نمی‌شوند و در backend session به‌صورت encrypted at rest نگهداری می‌شوند.
- `challenge_id` و `reset_token` نیز فقط بین BFF و Metapod جابه‌جا می‌شوند و
  در Browser داخل cookie رمز‌شده و `HttpOnly` نمایش داده می‌شوند.
- frontend فقط cookie-based request با `withCredentials: true` می‌فرستد.
- client-side guard فقط UX است؛ authorization واقعی روی هر endpoint backend
  با permission انجام می‌شود.

وقتی شناسهٔ پورتال بن سه با project سرویس متاپاد فرق دارد، در محیط BFF متغیر
`BON3_METAPOD_PROJECT_MAP` را با یک شیء JSON تنظیم کنید. نمونه برای projectهای
فعلی متاپاد `{"bon3":"metabank","bon3-partner":"metati"}` است. نگاشت فقط در
درخواست‌های خروجی به متاپاد اعمال می‌شود. کلید نشست‌ها و مقدار هدر `X-Bon3-Portal`
همچنان شناسهٔ پورتال بن سه است. اگر پورتالی در نگاشت نباشد، همان شناسه به‌عنوان
project ارسال می‌شود. بن سه مقدار نامعتبر را هنگام راه‌اندازی رد می‌کند.

انتخاب تم به session معتبر پورتال متصل است. backend از `b3_session`، user داخلی
متصل به subject پایدار Metapod و `portalName` همان session را استخراج می‌کند؛
browser حق ارسال user ID یا portal name در body این API را ندارد. رکورد با کلید
یکتای `(userId, portalName)` ذخیره می‌شود. `GET` در نبود preference یا پس از حذف
تم قبلی از catalog، تم پیش‌فرض جاری پورتال را ذخیره و برمی‌گرداند. پاسخ‌های این
دو endpoint cache نمی‌شوند و پورتال‌های public از persistence سمت سرور استفاده
نمی‌کنند.

## Fake token

در collection نهایی Metapod، endpointهای login، verify، resend، register،
password reset و refresh بدون `Authorization` فراخوانی می‌شوند. بنابراین
integration فعلی هیچ fake/bootstrap token به Metapod ارسال نمی‌کند.

اگر APISIX در محیط نهایی fake token اجباری می‌خواهد، تیم Metapod/APISIX باید
نام header، format، issuer، TTL، rotation و endpointهای مجاز آن را رسماً به
collection اضافه کند. تا قبل از آن، اضافه‌کردن token حدسی به کد ممنوع است.

## Portal login

### Browser → bon3-control

| مرحله            | Endpoint                           | Body                                                           |
| ---------------- | ---------------------------------- | -------------------------------------------------------------- |
| شروع             | `POST /api/auth/portal/start`      | `{ "username", "password" }`                                   |
| resend           | `POST /api/auth/portal/resend-otp` | `{}`                                                           |
| verify           | `POST /api/auth/portal/verify-otp` | `{ "otp" }`                                                    |
| اطلاعات و دسترسی | `GET /api/auth/portal/me`          | بدون body                                                      |
| تم جاری کاربر    | `GET /api/auth/portal/theme`       | بدون body                                                      |
| انتخاب تم        | `PUT /api/auth/portal/theme`       | `{ "name": "sport" }`                                          |
| refresh          | `POST /api/auth/portal/refresh`    | `{}` + CSRF header                                             |
| logout           | `POST /api/auth/logout`            | `{}`؛ بدون CSRF header برای قرارداد ثابت authentication widget |

Browser نباید `challenge_id`، password در verify، access token یا refresh token
ارسال کند.

### bon3-control → Metapod

| مرحله   | Endpoint                            | Body/Header                                 |
| ------- | ----------------------------------- | ------------------------------------------- |
| شروع    | `POST /api/metapod/v1/auth/login`   | `{ "project", "username", "password" }`     |
| resend  | `POST /api/metapod/v1/auth/resend`  | `{ "challenge_id" }`                        |
| verify  | `POST /api/metapod/v1/auth/verify`  | `{ "challenge_id", "otp" }`                 |
| profile | `GET /api/metapod/v1/me`            | `Authorization: Bearer <real access token>` |
| refresh | `POST /api/metapod/v1/auth/refresh` | `{ "refresh_token" }`                       |
| logout  | `POST /api/metapod/v1/auth/logout`  | `{ "refresh_token" }`                       |

`/me` یک مرحله مستقل است: بعد از verify موفق و هنگام اولین ورود به بخش اصلی
پورتال فراخوانی می‌شود. verify نباید در داخل خودش `/me` را صدا بزند.

اگر `b3_session` در درخواست `/me` وجود نداشته باشد ولی `b3_access` معتبر باشد،
BFF فقط زمانی cookie نشست را بازیابی می‌کند که digest همان access token به یک
نشست فعال همان کاربر Portal در MongoDB متصل باشد. tokenهای Control Portal و
نشست‌های ناشناخته، منقضی یا غیرفعال همچنان با `missing_session` رد می‌شوند.

OTP در تمام flowهای فعلی دقیقاً ۵ رقم است.

### ورود بیومتریک اپ موبایل

ورود بیومتریک فقط در Portal Shell مبتنی بر Capacitor فعال است. کاربر آن را پس
از ورود کامل username/password و OTP، از تنظیمات profile فعال می‌کند. Profile
از قرارداد محدود `portal.content.biometric.{status|enable|forget}.v1` استفاده
می‌کند؛ Host شناسه مبدأ را خودش به context اضافه می‌کند و فقط releaseهای
versioned خانواده‌ی `widget-profile-*` را می‌پذیرد. این قرارداد action ورود
ندارد. پیش از ذخیره، Host وجود نشست را با BFF تأیید می‌کند و
سپس از endpoint احراز‌شده‌ی
`POST /api/auth/portal/check-credentials` استفاده می‌کند؛ BFF نیز با access
token سروری نشست، `POST /api/metapod/v1/me/check-credentials` را صدا می‌زند و
تطابق portal نشست با `X-Bon3-Portal` جاری را کنترل می‌کند.
این endpoint تعلق username به کاربر جاری و password را بدون OTP و بدون صدور
token بررسی می‌کند. فقط بعد از پاسخ موفق، Host credential را با
`BIOMETRY_CURRENT_SET` در Keychain/Android Keystore ذخیره می‌کند؛ نسخه
browser/PWA هیچ fallback ذخیره‌سازی ندارد و widget هیچ‌گاه credential ذخیره‌شده
را دریافت نمی‌کند. غیرفعال‌سازی در profile با intent نسخه‌دار
`portal.content.biometric.forget.v1` انجام می‌شود.

در ورود بعدی widget ابتدا `portal.auth.biometric.status.v1` و سپس
`portal.auth.biometric.login.v1` را اجرا می‌کند. Portal Shell credential را با
احراز بیومتریک Native باز می‌کند و خودش `POST /api/auth/portal/start` را صدا
می‌زند. پاسخ intent فقط `status: otp_required`، `expiresIn` و `otpLength` است؛
username/password بازیابی‌شده به widget برنمی‌گردد. widget سپس همان endpoint
موجود `verify-otp` را با OTP پنج‌رقمی صدا می‌زند.

Intentهای `portal.auth.biometric.*.v1` فقط در طول عمر authentication widget
فعال‌اند و source id همان widget فعال را می‌پذیرند. جداسازی namespace و نبودن
`login` در قرارداد profile مانع استفاده‌ی content widget از credential
ذخیره‌شده برای شروع ورود می‌شود.

پس از تغییر/reset رمز، پاسخ `auth.credentials_invalid` یا انتخاب «خروج و
فراموش کردن این دستگاه»، intent `portal.auth.biometric.forget.v1` باید اجرا
شود. تغییر مجموعه Face ID/اثر انگشت نیز credential را در سطح سیستم‌عامل
بی‌اعتبار می‌کند.

اعتبارسنجی ورودی‌های احراز هویت در browser و BFF یکسان است:

- `username` بین ۳ تا ۱۲۸ کاراکتر است و فقط حروف انگلیسی، رقم و نشانه‌های
  `. _ @ -` را می‌پذیرد؛ فاصله و حروف فارسی/عربی مجاز نیست.
- `phone` دقیقاً ۱۱ رقم است و با `09` شروع می‌شود.
- `nationalCode` علاوه بر ۱۰ رقمی بودن، باید checksum کد ملی ایران را پاس کند؛
  مقادیر تکراری مانند `1111111111` معتبر نیستند.
- password ورود و رمز فعلی بین ۸ تا ۱۲۸ کاراکتر هستند. password جدید در
  ثبت‌نام، reset و change علاوه بر این طول باید حداقل یک حرف کوچک انگلیسی، یک
  حرف بزرگ انگلیسی، یک رقم و یک کاراکتر ویژه داشته باشد و شامل فاصله نباشد.
- OTP دقیقاً ۵ رقم است.

## Registration

ثبت‌نام فقط برای portalهایی فعال می‌شود که در auth registry frontend اجازه
دارند؛ flow فعلی مربوط به `bon3` است.

| Browser → BFF                                                                                            | BFF → Metapod                                                                                                                           |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/portal/register`                                                                         | `POST /api/metapod/v1/auth/register`                                                                                                    |
| body: `username`, `phone`, `nationalCode`, `password`, `passwordConfirmation`, `referral_code` (اختیاری) | body: `project`, `username`, `mobile`, `national_code`, `password`, `password_confirmation`, `referral_code` (فقط اگر مقدار داشته باشد) |
| `POST /api/auth/portal/register/verify` با `otp`                                                         | `POST /api/metapod/v1/auth/register/verify` با `challenge_id`, `otp`                                                                    |
| `POST /api/auth/portal/register/resend` با body خالی                                                     | `POST /api/metapod/v1/auth/register/resend` با `challenge_id`                                                                           |

verify ثبت‌نام token صادر نمی‌کند. بعد از فعال‌سازی حساب، کاربر باید با flow
Portal Login وارد شود.

## Partner registration

ثبت‌نام پورتال همکار یک flow چهارمرحله‌ای مستقل است و از endpointهای عمومی register
استفاده نمی‌کند:

| Browser → BFF                                                                                          | BFF → Metapod                                                                                                      |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `POST /api/auth/portal/partner/register` با `childNationalCode`, `childBirthDate`, `parentPhoneNumber` | `POST /api/metapod/v1/metati/register` با `child_national_code`, `child_birth_date`, `parent_phone_number`         |
| `POST /api/auth/portal/partner/register/resend` با body خالی                                           | `POST /api/metapod/v1/metati/register/resend` با `challenge_id`                                                    |
| `POST /api/auth/portal/partner/register/verify` با `otp`                                               | `POST /api/metapod/v1/metati/register/verify` با `challenge_id`, `otp`                                             |
| `POST /api/auth/portal/partner/register/complete` با `username`, `password`, `passwordConfirmation`    | `POST /api/metapod/v1/metati/register/complete` با `challenge_id`, `username`, `password`, `password_confirmation` |

Metapod این challenge را در قرارداد بیرونی خود `challenge_id` می‌نامد؛ BFF
آن را به‌عنوان `challengeId` داخلی فقط در cookie رمز‌شده و `HttpOnly` نگهداری
می‌کند و هرگز به Browser برنمی‌گرداند. پاسخ
مرحله complete داده یا token ندارد و فقط حساب را فعال می‌کند. کاربر سپس در
پورتال `bon3-partner` وارد می‌شود. برای دسترسی به همان حساب، این پورتال را در
`BON3_METAPOD_PROJECT_MAP` به project برابر `metati` نگاشت کنید. برای policy پروفایل
پورتال همکار مسیر `/api/metapod/v1/metati/me/profile` و مسیر تصمیم
`attributes.has_account` استفاده می‌شود. اطلاعات کامل کاربر از
`/api/metapod/v1/metati/me` قابل دریافت است.
هیچ‌کدام از مراحل ثبت‌نام پورتال همکار به access token یا header از نوع
`Authorization` نیاز ندارند.

## اینترنت‌بانک: اولین ورود و تغییر اجباری رمز

اینترنت‌بانک (project `internetbank`) ثبت‌نام و فراموشی رمز در پورتال ندارد:
کاربر در شعبه ساخته می‌شود و رمز موقت هشت‌رقمی می‌گیرد. ورود همان flow عادی
Portal Login است. در اولین ورود، verify متاپاد به‌جای token مقدار
`password_change_required: true` و یک `password_change_token` یک‌بارمصرف
(۳۰۰ ثانیه) برمی‌گرداند.

| Browser → BFF                                                                | BFF → Metapod                                                                     |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `POST /api/auth/portal/verify-otp` با `otp`                                  | `POST /api/metapod/v1/auth/verify` → `password_change_required` و token           |
| `POST /api/auth/portal/first-password` با `password`, `passwordConfirmation` | `POST /api/metapod/v1/auth/password/first` با `password_change_token`, `password` |

در این حالت `verify-otp` نشستی باز نمی‌کند و
`{ ok: true, passwordChangeRequired: true, expiresIn }` برمی‌گرداند. BFF token
را در cookie رمز‌شده و `HttpOnly` به نام `b3_password_change` نگه می‌دارد که
فقط به `/api/auth/portal/first-password` فرستاده می‌شود و به پورتال شروع ورود
گره خورده است؛ `X-Bon3-Portal` متفاوت با `invalid_password_change` رد
می‌شود. پس از موفقیت، متاپاد همه نشست‌ها را revoke می‌کند و کاربر دوباره با
رمز جدید و OTP وارد می‌شود. این رفتار عمومی است و برای هر پورتالی که project
متاپادش `password_change_required` برگرداند کار می‌کند.

قرارداد frontend: `docs/auth/internetbank-auth-frontend.md` و
`docs/auth/internetbank-auth.postman_collection.json`.

## Username recovery

برای `bon3` و `bon3-partner` (header ‏`X-Bon3-Portal` فقط روی `forgot`). challenge در cookie
‏`HttpOnly` ‏`b3_username_forgot` می‌ماند و به browser نمی‌رسد.

| Browser → BFF                                                       | BFF → Metapod                                                                           |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `POST /api/auth/portal/username/forgot` با `phone`                  | `POST /api/metapod/v1/auth/username/forgot` با `project`, `phone`                       |
| `POST /api/auth/portal/username/forgot/verify` با `otp`, `username` | `POST /api/metapod/v1/auth/username/forgot/verify` با `challenge_id`, `otp`, `username` |

شماره ناشناخته همان پاسخ موفق را می‌گیرد. ارسال مجدد یعنی تکرار `forgot` پس از
`resendAfter`. پس از verify موفق، متاپاد همه نشست‌ها را revoke می‌کند، BFF
cookieهای نشست را پاک می‌کند و frontend کاربر را به صفحه ورود می‌برد. BFF
خطای اختصاصی نمی‌سازد؛ قواعد فیلدها و خطاهای متاپاد (مثلاً HTTP 400 با کد
عمومی `7135`) بدون تغییر به browser می‌رسند.

قرارداد frontend: `docs/auth/portal-username-recovery-frontend.md` و
`docs/auth/portal-username-recovery.postman_collection.json`.

## Password reset

| Browser → BFF                                                           | BFF → Metapod                                                                  |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `POST /api/auth/portal/password-reset/start` با `phone`, `nationalCode` | `POST /api/metapod/v1/auth/password/forgot` با `phone`, `national_code`        |
| `POST /api/auth/portal/password-reset/verify` با `otp`                  | `POST /api/metapod/v1/auth/password/forgot/verify` با `challenge_id`, `otp`    |
| `POST /api/auth/portal/password-reset/resend` با body خالی              | `POST /api/metapod/v1/auth/password/forgot/resend` با `challenge_id`           |
| `POST /api/auth/portal/password-reset/complete` با `password`           | `POST /api/metapod/v1/auth/password/forgot/reset` با `reset_token`, `password` |

قرارداد کامل و acceptance collection:

- `docs/metapod/password-reset-contract.md`
- `docs/metapod/metapod-password-reset.postman_collection.json`
- `docs/metapod/metapod-password-reset.postman_environment.json`

پس از reset موفق، frontend به login برمی‌گردد. Metapod نباید token جدید صادر
کند و باید همه session/tokenهای قبلی user را revoke کند.

## Authenticated password change

| Browser → BFF                                                                                      | BFF → Metapod                                                                                                                           |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/portal/change-password` با `oldPassword`, `newPassword`, `newPasswordConfirmation` | `POST /api/metapod/v1/me/change-password` با bearer access token سمت سرور و `old_password`, `new_password`, `new_password_confirmation` |

Browser هیچ access/refresh tokenی برای change-password، refresh یا logout
نمی‌فرستد. BFF token را از session رمزشده می‌خواند. تأیید رمز
جدید قبل از فراخوانی upstream در BFF هم validate می‌شود.

## Cookie model

| Cookie                      | محتوا                                  | دسترسی Browser JS | Path                                | حداکثر عمر            |
| --------------------------- | -------------------------------------- | ----------------- | ----------------------------------- | --------------------- |
| `b3_login_challenge`        | state رمز‌شده login challenge          | `HttpOnly`        | `/`                                 | ۱۲۰ ثانیه             |
| `b3_registration_challenge` | challenge ثبت‌نام رمز‌شده              | `HttpOnly`        | `/api/auth/portal/register`         | ۱۲۰ ثانیه             |
| `b3_partner_registration`   | challenge رمز‌شده ثبت‌نام پورتال همکار | `HttpOnly`        | `/api/auth/portal/partner/register` | ۱۲۰ ثانیه             |
| `b3_password_reset`         | challenge یا reset token رمز‌شده       | `HttpOnly`        | `/api/auth/portal/password-reset`   | ۶۰۰ ثانیه             |
| `b3_password_change`        | token یک‌بارمصرف تغییر رمز اولین ورود  | `HttpOnly`        | `/api/auth/portal/first-password`   | عمر token (۳۰۰ ثانیه) |
| `b3_session`                | شناسه opaque نشست BFF                  | `HttpOnly`        | `/`                                 | عمر refresh session   |
| `b3_access`                 | JWT داخلی بن سه، نه token متاپاد       | `HttpOnly`        | `/`                                 | حداکثر ۸ ساعت         |
| `b3_csrf`                   | CSRF token                             | قابل خواندن       | `/`                                 | عمر session           |
| `b3_viewer`                 | HMAC سطح KYC، نقش و دسترسی کاربر       | قابل خواندن       | `/`                                 | حداکثر ۸ ساعت         |

کش منوی خدمات بر اساس پورتال، زبان، کانال، هویت، نقش‌ها، مجوزها و سطح KYC جدا می‌شود.
دسترسی و KYC صفحهٔ متصل نیز با policy مشترک صفحه اعمال می‌شود؛ تغییر سطح KYC نباید
منوی سطح قبلی را از کش برگرداند. نسخهٔ کلید `bon3:service-category:v3:` است؛
کلیدهای نسخهٔ قبلی مصرف نمی‌شوند و با TTL موجود منقضی می‌شوند.

`b3_viewer` فقط برای این است که Portal Shell بفهمد BFF توکن را با سطح KYC یا
نقش دیگری دوباره صادر کرده (مثلاً بعد از KYC از طریق سرویسی با
`refreshesSession`) و داده‌های per-user را بدون polling دوباره بگیرد. مقدار آن
HMAC با کلیدی است که با HKDF از `BON3_AUTH_SECRET` مشتق می‌شود؛ چون فضای
شماره موبایل کوچک است، hash ساده قابل برگرداندن بود و HMAC بدون کلید سرور قابل
محاسبه یا برگرداندن نیست. سرور هرگز این cookie را نمی‌خواند، پس دست‌کاری آن
هیچ دسترسی‌ای نمی‌دهد؛ `b3_access` و `b3_session` همچنان `HttpOnly` هستند.

وضعیت غیرحساس دیده‌شدن intro با کلید portal-specific در `localStorage` ثبت
می‌شود. Portal Shell هم‌زمان cookie قابل‌خواندن، host-only و
`SameSite=Lax` با نام `bon3_portal_intro_v1_<portalName>` و عمر یک سال
می‌نویسد تا در Safari Private Mode یا WebViewهایی که Storage API را رد می‌کنند
از نمایش تکراری intro جلوگیری شود. این cookie هیچ identity، token یا challenge
ای ندارد و remote authentication widget مستقیماً storage مرورگر را مدیریت
نمی‌کند.

در production همه cookieها `Secure` و `SameSite=Lax` هستند. mutationهای نشست
همه cookieها host-only هستند: پاسخ `Set-Cookie` نباید attribute `Domain` داشته
باشد. در نتیجه cookie فقط به hostname عمومی همان response تعلق دارد و بین
subdomainها share نمی‌شود. gateway/CDN نیز مجاز نیست `Domain` را به cookie اضافه
یا بازنویسی کند. قبل از ورود controllerهای Portal Auth، backend مقدار
`X-Bon3-Portal` را با `Origin.hostname` یا hostname معتبر request و فهرست
`domains` همان portal تطبیق می‌دهد؛ mismatch باید پیش از هر `Set-Cookie`
fail-closed شود. فهرست خالی `domains` نیز برای browser auth مجاز نیست و با
`portal_domain_not_configured` رد می‌شود. port جزو scope استاندارد cookie نیست؛ محیط local برای جداسازی
Portal Shell و Control Portal باید hostnameهای متفاوت داشته باشد و اتکا به
`localhost:4200` در برابر `localhost:4303` جداسازی امنیتی ایجاد نمی‌کند.

در production همه cookieها `Secure` و `SameSite=Lax` هستند. mutationهای نشست
مانند refresh باید double-submit CSRF را بررسی کنند. logout به‌صورت محدود از
CSRF مستثنا است تا قرارداد ثابت authentication widget را بپذیرد؛ این endpoint
فقط refresh token نگهداری‌شده در vault سرور را revoke و cookieهای محلی را پاک
می‌کند. همه پاسخ‌های auth
باید `Cache-Control: no-store` داشته باشند.

## Authorization source of truth

Metapod identity را authenticate و policyها را evaluate می‌کند. پاسخ `/me`
باید فقط permission نهایی user را برگرداند. `bon3-control` نتیجه را normalize
و روی routeهای backend enforce می‌کند. UI همان permissionها را برای مخفی‌کردن
route/menu/action استفاده می‌کند، اما تصمیم نهایی همیشه backend است.

نبود permission، resource ناشناخته، scope ناشناخته یا user بدون group همگی
به معنی deny هستند.

## دسترسی bon3-control-portal

Resource authorization:

```text
bon3-control-portal
```

Scopeها:

| Permission       | کاربرد                                                         |
| ---------------- | -------------------------------------------------------------- |
| `users.read`     | مشاهده کاربران کنترل پورتال؛ فقط admin و super-admin           |
| `users.manage`   | ایجاد/ویرایش/غیرفعال‌سازی کاربران؛ فقط super-admin             |
| `pages.read`     | مشاهده dashboard، portal/page/layout catalog، releaseها و docs |
| `pages.write`    | ایجاد، ویرایش، حذف و publish صفحه/layout/category              |
| `widgets.write`  | ایجاد، ویرایش، assign و publish widget release                 |
| `intent.publish` | انتشار intentهای runtime                                       |
| `admin.manage`   | portal، service registry، channel و تنظیمات مدیریتی            |

احراز هویت کاربران پورتال به channel وابسته نیست. Channel فقط availability و
origin مجاز را کنترل می‌کند. اگر authentication widget به یک پورتال assign شود،
همان flow برای تمام channelهای فعال آن پورتال اجرا می‌شود؛ role/permission و session
policy نباید در تنظیمات channel تعریف شوند.

Group/role matrix:

| Group/Role | Permissions                                                    |
| ---------- | -------------------------------------------------------------- |
| `admin`    | همه پنج permission                                             |
| `editor`   | `pages.read`, `pages.write`, `widgets.write`, `intent.publish` |
| `viewer`   | فقط `pages.read`                                               |

هر user پنل مدیریت باید دقیقاً در یکی از این سه group باشد. role برای نمایش نوع
حساب و permission برای enforcement است.

قرارداد `/me` مورد انتظار control portal:

```json
{
   "success": true,
   "data": {
      "id": "stable-user-id",
      "phone": "09121234567",
      "roles": ["editor"],
      "groups": ["editor"],
      "permissions": ["pages.read", "pages.write", "widgets.write", "intent.publish"]
   }
}
```

`permissions` باید خروجی نهایی policy evaluation باشد و scope تعریف‌شده ولی
غیرمجاز نباید در آرایه ظاهر شود.

### Route/UI matrix کنترل‌پورتال

| بخش                               | Permission      |
| --------------------------------- | --------------- |
| Dashboard                         | `pages.read`    |
| Page catalog و Widget docs        | `pages.read`    |
| Categories و Layout builder       | `pages.write`   |
| Widget releases                   | `widgets.write` |
| Portal manager و Service registry | `admin.manage`  |

ذخیره/publish/delete در backend با همان permission محافظت می‌شود؛ مخفی‌کردن
دکمه در Angular کافی نیست.

## دسترسی portal-shell

برای پورتال کاربران نهایی، roleهای `admin/editor/viewer` اجباری نیستند. role و
groupها متعلق به کسب‌وکار همان portal هستند؛ برای مثال `customer`, `teller` یا
branch membership. دسترسی صفحه و widget از resourceهای Metapod می‌آید.

Resource types:

| Type     | نمونه resource                           | Scopeها                         | capability نرمال‌شده در BFF |
| -------- | ---------------------------------------- | ------------------------------- | --------------------------- |
| `page`   | `dashboard`, `loans-dashboard`           | حداقل `view`                    | `page:<resource>:<scope>`   |
| `widget` | `account-balance`, `loan-approve-widget` | `view`, در صورت نیاز `interact` | `widget:<resource>:<scope>` |

نمونه `/me` برای portal-shell:

```json
{
   "success": true,
   "data": {
      "id": "stable-user-id",
      "username": "09121234567",
      "kyc_level": "registered",
      "roles": ["customer"],
      "branches": ["/branches/region-north/br-0113"],
      "permissions": {
         "page": {
            "dashboard": ["view"],
            "loans-dashboard": ["view"]
         },
         "widget": {
            "account-balance": ["view"],
            "loan-approve-widget": ["view", "interact"]
         }
      }
   }
}
```

BFF این پاسخ را به capabilityهای زیر تبدیل می‌کند:

```text
pages.read
page:dashboard:view
page:loans-dashboard:view
widget:account-balance:view
widget:loan-approve-widget:view
widget:loan-approve-widget:interact
```

قواعد:

- resource name و scope باید فقط شامل letter/number و `._-` باشند.
- page/menu/layout با `visibleRoles`, `visibleUsers` و
  `requiredPermissions` فیلتر می‌شود.
- `requiredPermissions` باید از capability canonical بالا استفاده کند.
- منطق همیشه AND است: KYC و همهٔ permissionهای انتخاب‌شده باید برقرار باشند.
- widget بدون `view` نباید render یا bundle آن برای user resolve شود.
- action حساس widget باید علاوه بر `interact` در backend مقصد دوباره authorize
  شود؛ permission نمایش widget مجوز اجرای عملیات بانکی نیست.
- branch/tenant ownership باید در backend مقصد enforce شود و صرف role کافی
  نیست.

### کاتالوگ permission پورتال و تخصیص در صفحه‌ساز

Control Portal گزینه‌ها را از
`GET /api/admin/portal-catalog/:portalName/permissions` (مجوز `pages.read`)
می‌خواند. BFF کاتالوگ عمومی Metapod
`GET /api/metapod/v1/authz/catalog?project=<portalName>` را بدون token صدا
می‌زند و آن را به `{ page: string[], widget: string[] }` با همان کلیدهای
`type:resource:scope` تبدیل می‌کند. `portalName` همان `project` متاپاد است.

- **صفحه:** در تنظیمات صفحه، `requiredPermissions` از بخش `page` کاتالوگ با
  multi-select انتخاب می‌شود. نبود آن برای کاربر یعنی صفحه از منو حذف می‌شود و
  درخواست مستقیم آن `403 page_forbidden` می‌گیرد. Portal Shell در این حالت به
  `/:portalName/:lang/page-forbidden` می‌رود.
- **ویجت:** ریلیز ویجت سراسری است و permission ندارد. روی هر slot در صفحه‌ساز،
  `requiredPermissions` از بخش `widget` کاتالوگ همان پورتال انتخاب می‌شود
  (فقط کلید `widget:<resource>:<scope>`). اگر کاربر آن را نداشته باشد، rendered
  layout به‌جای slot فقط `{ type: 'slot', slotId, access: 'forbidden' }` می‌فرستد
  (بدون widget، release، buildUrl یا SRI) و Portal Shell پیام «شما به این بخش
  دسترسی ندارید» را نشان می‌دهد. proxy سرویس‌های همان ویجت نیز `403
permission_denied` می‌دهد. لیست permission هیچ slotی به browser ارسال نمی‌شود.
- **داخل ویجت:** Portal Shell بخش `permissions.widget` پاسخ `/me` را
  (`resource -> scopes`) در `RuntimeConfigService.widgetPermissions` نگه می‌دارد
  و از طریق `WidgetContext.permissions` به هر ویجت می‌دهد (بعد از خروج خالی است).
  ویجت از آن برای سطح دسترسی داخلی استفاده می‌کند و backend دوباره authorize
  می‌کند.

کاتالوگ و `/me` در Metapod حدود یک دقیقه cache می‌شوند، پس grant تازه ممکن است
با یک refresh ظاهر شود.

### سیاست نمایش KYC در layout

`kycChecks` در portal catalog یک یا چند مرز مستقل را فعال می‌کند:

- `route`: guard مسیرهای Portal Shell؛
- `layout`: فیلتر page، menu و آیتم‌های rendered layout؛
- `proxy`: مجوز دسترسی widget به سرویس backend در BFF.

هر page و هر widget/service/category یک policy صریح `kycVisibility` دارد:

| مقدار        | `registered` | `verified` |
| ------------ | ------------ | ---------- |
| `all`        | نمایش        | نمایش      |
| `registered` | نمایش        | مخفی       |
| `verified`   | مخفی         | نمایش      |

layout قدیمی با `allowWithoutKyc: true` مانند `all` و مقدار false یا غایب
مانند `verified` تفسیر می‌شود. هر matrix فقط در مرز انتخاب‌شده اعمال می‌شود.
برای رکوردهای قدیمی، `kycEnabled=true` معادل فعال‌بودن هر سه مرز و مقدار
`false` معادل هیچ‌کدام است. در مرزهای فعال، BFF همین matrix را برای فهرست menu،
دسترسی مستقیم به page، تولید rendered layout و اجازه‌دادن به proxy سرویس اعمال
می‌کند. برای proxy، ویجت `all` با context معتبر پورتال و بدون session یا
Metapod token قابل استفاده است؛ ویجت‌های `registered` و `verified` فقط با
سطح دقیق متناظر مجازند و BFF در این حالت token واقعی را از vault به
سرویس مقصد اضافه می‌کند. Browser هیچ tokenی به proxy نمی‌دهد. `showInMenu: false`
فقط صفحه را از منو حذف می‌کند و KYC route همچنان
در backend enforce می‌شود. درخواست مستقیم صفحه‌ای که فقط به‌دلیل policy سطح
KYC قابل نمایش نیست با `403` و کد پایدار `kyc_required` یا
`kyc_level_forbidden` پاسخ داده می‌شود. Portal Shell برای `kyc_required`
صفحهٔ اختصاصی وضعیت KYC را نشان می‌دهد تا مرحلهٔ فعلی کاربر و غیرفعال‌بودن
خدمت تا تکمیل احراز هویت را نمایش دهد. `kyc_level_forbidden` به‌معنای ممنوعیت
یک سطح دیگر است و نباید کاربر verified را ناقص معرفی کند. برای `kyc_level_forbidden`
صفحهٔ جدا `/:portalName/:lang/kyc-level-forbidden` با عنوان «دسترسی محدود است» و
پیام «این قابلیت برای سطح فعلی احراز هویت شما در دسترس نیست» نمایش داده می‌شود
(به `/not-found` نمی‌رود و کاربر را به تکمیل احراز هویت دعوت نمی‌کند). routeهای
منو که `kycGuard` دارند (مثل `transfers` و `services/:serviceKey`) وقتی مرز
`route` فعال است و `kyc_level` کاربر `verified` نیست، به همان صفحهٔ `kyc-required`
می‌روند؛ toast و بازگشت به dashboard حذف شده است. صفحهٔ واقعاً
ناموجود همچنان به `/not-found` می‌رود. UI-only filtering مرز امنیتی محسوب
نمی‌شود و schema صفحهٔ محدودشده به browser ارسال نمی‌شود.

## دکمه‌ی Back بعد از ورود

`portalAuthFeatureGuard` (routeهای `intro`، `login`، `register`، `otp` و
`forgot-password`) وقتی کاربر وارد شده است (`PortalAuthService.isAuthenticated()`) و
ناوبری از نوع `popstate` باشد (دکمه‌ی Back/Forward مرورگر یا PWA)، به dashboard
هدایت می‌کند و ورودی history را جایگزین می‌کند؛ پس Back از dashboard دوباره به لاگین یا
OTP برنمی‌گردد. فقط `popstate` مدیریت می‌شود: ناوبری صریح (مثلاً بعد از منقضی‌شدن
نشست) هرگز redirect نمی‌شود، بنابراین با guard نشست حلقه نمی‌سازد.

## Runtime initialization

صفحات intro/login/register/OTP/password-reset نباید `runtime-config` یا config
پورتال را دریافت کنند. پس از login و هنگام ورود به route اصلی:

```text
GET /api/auth/portal/me
  -> GET /config/runtime-config.json
  -> GET /api/:lang/:portalName/config
  -> render dashboard/shell
```

هنگام بازگشت به داشبورد پورتال محافظت‌شده، میزبان `/me` را دوباره دریافت
می‌کند تا KYC و دسترسی‌های نشست پس از تکمیل فرایند در ویجت تازه شوند.
درخواست `/me` در همان navigation با بررسی اولیهٔ نشست مشترک است؛ ورود اولیه
دو درخواست ایجاد نمی‌کند. فقط پس از موفقیت آن، چیدمان، منو و دسته‌بندی
خدمات refresh می‌شوند. در صورت قطع ارتباط، خطای سرویس یا timeout، پروفایل
قبلی پاک می‌شود و صفحهٔ `/:portalName/:lang/session-unavailable` با پیام روشن
و دکمهٔ «تلاش مجدد» نمایش داده می‌شود. این صفحه خارج از گاردهای auth و
onboarding است؛ نمایش آن درخواست خودکار دیگری ایجاد نمی‌کند و به سؤال‌ها
redirect نمی‌شود. دکمه در طول retry غیرفعال است؛ موفقیت درخواست نشست، مسیر
معمول onboarding و داشبورد را ادامه می‌دهد و شکست مجدد همان صفحه را نگه
می‌دارد. `/me` و refresh هرکدام timeout ده‌ثانیه‌ای دارند. اگر `401` پس از
تلاش برای refresh باقی بماند، کاربر به login هدایت می‌شود. پورتال عمومی
`/me` دریافت نمی‌کند.

برای پورتال دارای onboarding، پس از موفقیت `/me` وضعیت onboarding بررسی
می‌شود. کاربر ناقص فقط به صفحهٔ منتشرشدهٔ onboarding هدایت می‌شود. اگر rendered
page در دسترس نباشد، Portal Shell به `/not-found` خارج از routeهای محافظت‌شده
می‌رود و هرگز به dashboard برنمی‌گردد؛ در نتیجه misconfiguration صفحه نمی‌تواند
بین dashboard و onboarding حلقهٔ redirect بسازد. صفحهٔ onboarding باید policy
صریح `kycVisibility=registered` یا `all` داشته باشد.

در اولین ورود کاربر بدون session، `401` درخواست‌های `/me` و refresh
بخشی از session discovery است. frontend این دو پاسخ موردانتظار را بدون toast
مصرف می‌کند و guard مسیریابی، کاربر را بدون نمایش خطا به login می‌برد.

## Refresh و logout

- refresh token واقعی فقط در backend token vault نگهداری می‌شود.
- Browser برای refresh فقط cookie session و CSRF header می‌فرستد.
- Metapod باید refresh-token rotation و reuse detection داشته باشد.
- logout ابتدا refresh token واقعی را فقط از token vault سمت backend می‌خواند،
  `POST /api/metapod/v1/auth/logout` را فراخوانی می‌کند و سپس نشست و cookie محلی
  را در همه حالت‌ها پاک می‌کند. Browser هیچ refresh tokenی دریافت یا ارسال نمی‌کند.
- بعد از تغییر group/role/policy، حداکثر در refresh بعدی و `/me` بعدی دسترسی
  جدید اعمال شود.

## Error handling

خطاهای معتبر Metapod با متن و کد امن خود Metapod به frontend برمی‌گردند:
برای قرارداد legacy از `errorDetail.message` و `exceptionCode` و برای
قرارداد `success: false` از `error` و `code` استفاده می‌شود. کدهای عمومی
`metapod_*` فقط وقتی fallback هستند که پاسخ Metapod پیام یا کد قابل‌استفاده‌ای
نداشته باشد. request ID upstream در metadata تشخیصی حفظ می‌شود، اما متن خطا،
token و body خام در log ثبت نمی‌شوند.

- `401`: identity/session/challenge/token نامعتبر یا منقضی
- `403`: identity معتبر ولی permission ناکافی
- `422`: payload یا business validation نامعتبر
- `429`: rate limit/cooldown همراه `Retry-After`
- `502`: پاسخ نامعتبر upstream
- `503`: dependency unavailable
- `504`: upstream timeout

raw error، stack trace، Keycloak detail، password، OTP، cookie، challenge،
access token و refresh token نباید به frontend یا log نشت کنند.

## Production checklist

- strict DTO validation با whitelist و رد field اضافه
- TLS یا private authenticated network بین APISIX/BFF/Metapod
- encryption key مستقل ۳۲ بایتی برای token vault و rotation plan
- rate limit login/register/reset بر اساس phone/IP/device
- OTP پنج‌رقمی، hash‌شده، یک‌بارمصرف، ۱۲۰ ثانیه، ۵ تلاش، ۶۰ ثانیه cooldown
- refresh rotation، reuse detection و revoke endpoint
- audit امن با request ID و phone mask/hash
- `Cache-Control: no-store` روی تمام auth responseها
- permission enforcement روی backend و deny by default
- تست role/group removal، expired/revoked token و cross-portal isolation

## شکاف‌های فعلی که قبل از production باید بسته شوند

1. پاسخ login/refresh فعلی `refresh_expires_in` و `token_type` را تضمین نکرده و
   BFF مجبور به fallback زمانی می‌شود.
2. قرارداد stable `error_code` فقط برای password-reset تضمین شده و هنوز برای
   login/register یکپارچه نیست.

مالکیت sprint، acceptance criteria و سایر کارهای production auth در
[`docs/roadmap.md`](../roadmap.md) نگهداری می‌شود. این بخش فقط
شکاف مستقیم قرارداد فعلی را ثبت می‌کند.

## Related documents

- `docs/apps/bon3-control-portal.md`
- `docs/metapod/password-reset-contract.md`
- `docs/architecture/README.md`
- `docs/operations/README.md`
- `docs/roadmap.md`
- Postman نهایی Metapod که تیم Metapod تحویل داده است

## قرارداد خطا در Swagger

در Swagger مسیر `/api/docs`، پاسخ `default` هر operation به response مشترک
`ApiError` و schema با نام `ApiErrorResponse` متصل است. از بخش Responses،
نمونه‌های validation، unauthorized، forbidden، not-found، conflict، unavailable،
timeout، internal و upstream قابل انتخاب‌اند. این مثال‌ها کاتالوگ خطای مشترک‌اند؛
به معنی امکان همه خطاها در همه endpointها نیستند. پاسخ اختصاصی endpoint حفظ می‌شود.

ساختار شامل `success: false`، `statusCode` منطبق با HTTP، `code` رشته یا عدد،
`message.fa/en` و `meta` است. `details` و `meta.requestId` اختیاری‌اند؛
validation در details آرایه پیام دارد و upstream می‌تواند کد عددی و اطلاعات امن خود را داشته باشد.
مثال‌ها از سازنده واقعی پاسخ خطا تولید می‌شوند. خطاهای تولیدشده در gateway خارج از
فیلتر برنامه ممکن است قالب دیگری داشته باشند. این مستندسازی رفتار API یا جریان auth
را تغییر نمی‌دهد؛ قرارداد درخواست‌های Postman نیز تغییری ندارد.

## Favicon پیش از احراز هویت

پاسخ context عمومی پورتال فیلد اختیاری `favicon` دارد که reference دارایی برندینگ
همان پورتال است. Shell در bootstrap و پیش از نمایش login آن را روی favicon تب
اعمال می‌کند؛ این کار config صفحه یا release ویجت را بارگذاری نمی‌کند. در نبود
آیکون یا context معتبر، favicon پیش‌فرض Shell اعمال می‌شود. یک index.html مشترک
کافی است؛ قبل از دریافت context ممکن است آیکون پیش‌فرض کوتاه‌مدت دیده شود.
آیکون نصب‌شده PWA/Native و manifest با favicon تب متفاوت‌اند و در این تغییر
پویا نشده‌اند. ابتدا API دارای این فیلد اختیاری و سپس Shell عرضه شود؛ Shell با API
قدیمی از fallback استفاده می‌کند.

## انقضای نشست هنگام درخواست داخل اپ

درخواست عادی داخل Portal Shell با HTTP 401 یک بار از مسیر refresh کوکی‌محور
بازیابی می‌شود. پاسخ موفق `{ok: true}` به معنی تمدید کوکی سرور است؛ انتظار
access/refresh token در بدنه مرورگر وجود ندارد. درخواست اصلی پس از موفقیت تکرار می‌شود.
بدون cookie قابل‌خواندن `b3_csrf` نشستی برای تمدید وجود ندارد و browser اصلاً refresh
نمی‌فرستد؛ سرور نیز برای درخواست بدون `b3_session` پیش از بررسی CSRF پاسخ
`401/missing_session` می‌دهد.
اگر refresh با 401 یا `403/csrf_invalid` رد شود، 401 درخواست اصلی برای interceptor
ناوبری حفظ می‌شود و مسیر login همان پورتال و زبان با replaceUrl باز می‌شود.
401 تکرار درخواست نیز بدون حلقه refresh به login هدایت می‌شود. خطای شبکه یا
503 تمدید به انقضای قطعی نشست تبدیل نمی‌شود. رفتار درخواست‌های SKIP_AUTH و
صفحات ورود/ثبت‌نام تغییر نمی‌کند.

## Communications sessions

Portal mailbox routes `/api/portal/:portalName/:lang/communications/**` require a live, hydrated portal session and verify the route portal against its server-owned internal user reference. The raw SSE stream revalidates the session before each batch and at its 15-second heartbeat; logout, expiry or access-token rebinding closes it at the next check. Internal `/api/admin/communications/:portalName/:userId/**` routes use authoritative control identity, `admin.manage`, the existing internal IP boundary and CSRF on writes. There is no public bot webhook or browser-provided owner identity. See [communications contract](../architecture/communications.md) and [Postman collection](bon3-communications.postman_collection.json).

### Communication widget authorization

The host uses its mounted release ID as `ServiceIntentContext.sourceServiceId`; it does not accept an owner or source identity from widget payloads. Only versioned `widget-chat-*` releases can list/send chat messages and receive chat events; only versioned `widget-notifications-*` releases can list/read notifications and receive notification events. The shared policy rejects missing/unrelated/malformed sources and cross-capability calls before transport. The host bridge also denies unauthorized event subscriptions and revokes retained capabilities on unmount. Backend session and portal ownership checks remain unchanged. See [the source policy and lifecycle contract](../architecture/communications.md#authorized-communication-widget-sources).

### کوکی‌ها روی دامنهٔ بدون HTTPS

در production همهٔ کوکی‌های احراز هویت `Secure` هستند و مرورگر آن‌ها را روی HTTP
نگه نمی‌دارد. `BON3_INSECURE_COOKIE_HOSTS` (فهرست hostها با ویرگول) فقط برای
تست موقت یک دامنه که هنوز HTTPS ندارد این ویژگی را خاموش می‌کند و نباید روی دامنهٔ
واقعی مشتری بماند. کوکی‌ها روی این hostها بدون رمزنگاری جابه‌جا می‌شوند.
