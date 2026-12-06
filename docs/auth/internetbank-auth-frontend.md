# احراز هویت اینترنت‌بانک — قرارداد Frontend

این سند برای تیم frontend ویجت احراز هویت اینترنت‌بانک است. همه درخواست‌ها
به `bon3-control` (BFF) و با آدرس نسبی `/api` فرستاده می‌شوند، نه مستقیم
به Keycloak. endpointها همان endpointهای ورود بن سه و متاتی هستند؛ تنها چیز
جدید مرحله «تغییر اجباری رمز در اولین ورود» است.

Postman: `docs/auth/internetbank-auth.postman_collection.json`

## تفاوت با بن سه و متاتی

- اینترنت‌بانک **ثبت‌نام** و **فراموشی رمز** ندارد. کاربر در شعبه ساخته
  می‌شود و یک رمز موقت هشت‌رقمی چاپی می‌گیرد. لینک ثبت‌نام و «رمز را فراموش
  کرده‌ام» را نشان ندهید.
- اولین ورود: نام کاربری + رمز موقت → OTP → **صفحه تعیین رمز جدید** → برگشت به
  صفحه ورود → نام کاربری + رمز جدید → OTP → ورود.
- `challenge_id`، `password_change_token` و tokenها هرگز به browser
  نمی‌رسند. BFF چالش و مجوز یک‌بارمصرف تغییر رمز را در کوکی رمز‌شدهٔ `HttpOnly` و توکن‌های Keycloak را در نشست رمز‌شدهٔ سمت سرور نگه می‌دارد. کافی است همه
  درخواست‌ها `withCredentials: true` باشند.

## قواعد مشترک

- Header ‏`X-Bon3-Portal: internetbank` برای `start` و `first-password`
  لازم است. این مقدار را از پورتال جاری بخوانید و hard-code نکنید.
- همه پاسخ‌ها envelope دارند:

```json
{
   "success": true,
   "statusCode": 201,
   "message": { "fa": "...", "en": "..." },
   "data": {},
   "meta": {}
}
```

```json
{
   "success": false,
   "statusCode": 401,
   "code": "missing_login_challenge",
   "message": { "fa": "...", "en": "..." },
   "meta": {}
}
```

- `username`: کد ملی (۳ تا ۱۲۸ کاراکتر، فقط حروف انگلیسی، رقم و `. _ @ -`).
- password ورود: ۸ تا ۱۲۸ کاراکتر (رمز موقت هشت‌رقمی هم معتبر است).
- رمز جدید: ۸ تا ۱۲۸ کاراکتر، حداقل یک حرف کوچک انگلیسی، یک حرف بزرگ، یک رقم و
  یک کاراکتر ویژه، بدون فاصله.
- OTP دقیقاً ۵ رقم است (در محیط local با mock: `00000`).

## Flow

```text
[ورود] username + password ──► POST /api/auth/portal/start
                                  │
[OTP]  otp ───────────────────► POST /api/auth/portal/verify-otp
                                  │
             ┌────────────────────┴─────────────────────┐
  data.passwordChangeRequired === true          data = { ok: true }
             │                                          │
[رمز جدید] password + passwordConfirmation      GET /api/auth/portal/me
  ──► POST /api/auth/portal/first-password       ورود کامل
             │
  پیام موفقیت، برگشت به [ورود] (فرم خالی)
```

### ۱. شروع ورود

`POST /api/auth/portal/start`

```json
{ "username": "0099000016", "password": "48213097" }
```

پاسخ موفق: `data = { "expiresIn": 120, "otpLength": 5 }` — تایمر OTP را با
`expiresIn` شروع کنید.

ارسال مجدد OTP پس از پایان تایمر: `POST /api/auth/portal/resend-otp` با body
خالی `{}`.

### ۲. تأیید OTP

`POST /api/auth/portal/verify-otp`

```json
{ "otp": "00000" }
```

دو پاسخ موفق ممکن است:

| حالت                  | `data`                                                             | کار frontend                                   |
| --------------------- | ------------------------------------------------------------------ | ---------------------------------------------- |
| ورود عادی             | `{ "ok": true }`                                                   | نشست باز شده؛ `GET /api/auth/portal/me` و ورود |
| اولین ورود (رمز موقت) | `{ "ok": true, "passwordChangeRequired": true, "expiresIn": 300 }` | نشستی باز **نشده**؛ صفحه تعیین رمز جدید        |

حتماً `passwordChangeRequired === true` را بررسی کنید؛ `ok: true` به‌تنهایی
یعنی ورود کامل نیست. در حالت دوم کاربر `expiresIn` ثانیه (۵ دقیقه) برای ثبت
رمز جدید وقت دارد؛ بعد از آن باید دوباره از مرحله ۱ وارد شود.

### ۳. تعیین رمز جدید (فقط اولین ورود)

`POST /api/auth/portal/first-password` با header ‏`X-Bon3-Portal`

```json
{ "password": "NewStrongPass123!", "passwordConfirmation": "NewStrongPass123!" }
```

پاسخ موفق: `data = { "ok": true }`. نشستی باز نمی‌شود. پیام «رمز عبور با
موفقیت تغییر کرد، دوباره وارد شوید» نشان دهید، فرم ورود را خالی کنید و کاربر
را به مرحله ۱ برگردانید. حالا ورود با رمز جدید به‌صورت عادی تمام می‌شود.

### ۴. بعد از ورود

`GET /api/auth/portal/me`، `POST /api/auth/portal/refresh` و
`POST /api/auth/logout` مثل بن سه کار می‌کنند. برای refresh، header
`X-CSRF-Token` برابر cookie قابل‌خواندن `b3_csrf` است.

## خطاها

| `code`                                      | HTTP      | معنا و رفتار پیشنهادی                                      |
| ------------------------------------------- | --------- | ---------------------------------------------------------- |
| `validation_failed`                         | 400       | ورودی نامعتبر؛ `details` فیلدها را می‌گوید                 |
| `password_confirmation_mismatch`            | 400       | رمز و تکرار آن یکی نیستند                                  |
| `missing_login_challenge`                   | 401       | challenge ورود نیست یا منقضی شده؛ برگشت به مرحله ۱         |
| `missing_password_change`                   | 401       | زمان تعیین رمز تمام شده؛ برگشت به مرحله ۱                  |
| `invalid_password_change`                   | 401       | token نامعتبر یا مربوط به پورتال دیگر؛ برگشت به مرحله ۱    |
| `invalid_portal_project`                    | 422       | header ‏`X-Bon3-Portal` نیست یا نامعتبر است                |
| `auth_rate_limited`                         | 429       | تلاش زیاد؛ به header ‏`Retry-After` (ثانیه) احترام بگذارید |
| `keycloak_timeout` / `keycloak_unavailable` | 504 / 502 | Keycloak در دسترس نیست؛ «بعداً تلاش کنید»                   |
