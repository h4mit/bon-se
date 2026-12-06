# قرارداد بازیابی رمز عبور Metapod

نسخه قرارداد: `1.0.0`

این سند قرارداد بایگانی‌شدهٔ بازیابی رمز با Metapod را ثبت می‌کند. پورتال‌های فعلی از Keycloak و افزونهٔ Bon3 استفاده می‌کنند. [قرارداد فعلی احراز هویت](../auth/authentication-authorization.md) · [راهنمای Keycloak](../keycloak/README.md)

## مرز مسئولیت

```text
portal-shell / bon3-control-portal
                 |
                 | cookie-based HTTPS requests
                 v
          bon3-control (BFF)
                 |
                 | server-to-server JSON requests
                 v
               APISIX
                 |
                 v
               Metapod
```

- Browser فقط endpointهای `bon3-control` را فراخوانی می‌کند.
- Browser هرگز `challenge_id` یا `reset_token` را دریافت یا ارسال نمی‌کند.
- `bon3-control` مقدار `challenge_id` و سپس `reset_token` را از پاسخ
  Metapod خوانده و داخل cookie رمز‌شده، `HttpOnly`، محدود به مسیر password
  reset نگه می‌دارد.
- وجود `challenge_id` و `reset_token` در body این سند و Postman فقط مربوط به
  ارتباط مستقیم BFF با Metapod و تست مستقیم Metapod است.
- هیچ‌کدام از چهار endpoint زیر به `Authorization` header، access token،
  refresh token، fake token یا bootstrap token نیاز ندارند. تشخیص مسیر و
  مبدأ سرویس با APISIX انجام می‌شود.
- تمام درخواست‌ها و پاسخ‌ها `Content-Type: application/json` و
  `Cache-Control: no-store` داشته باشند.

## خلاصه فلو

```text
forgot(phone, national_code)
  -> challenge_id + OTP

verify(challenge_id, otp)
  -> one-time reset_token

reset(reset_token, password)
  -> password changed + all previous sessions revoked
```

`resend` فقط در مرحله challenge مجاز است و OTP قبلی را باطل می‌کند.

## Envelope مشترک

پاسخ موفق:

```json
{
   "success": true,
   "requestId": "01JBASEEXAMPLE",
   "error": null,
   "error_code": null,
   "code": 200,
   "data": {}
}
```

پاسخ ناموفق:

```json
{
   "success": false,
   "requestId": "01JBASEEXAMPLE",
   "error": "درخواست قابل انجام نیست.",
   "error_code": "AUTH_PASSWORD_RESET_INVALID",
   "code": 401,
   "data": null
}
```

`error_code` باید ثابت، ماشینی و مستقل از زبان باشد. متن `error` نباید مشخص
کند phone، national code، OTP یا user کدام‌یک اشتباه یا ناموجود بوده است.

## 1. شروع بازیابی رمز عبور

```http
POST /api/metapod/v1/auth/password/forgot
```

Request:

```json
{
   "phone": "09121234567",
   "national_code": "0013542710"
}
```

Validation:

- `phone`: دقیقاً با الگوی `^09\d{9}$`
- `national_code`: دقیقاً با الگوی `^\d{10}$`
- field اضافه با `422 AUTH_PAYLOAD_INVALID` رد شود.

Response `200`:

```json
{
   "success": true,
   "requestId": "01JBASEEXAMPLE",
   "error": null,
   "error_code": null,
   "code": 200,
   "data": {
      "challenge_id": "opaque-random-value",
      "expires_in": 120,
      "otp_length": 5,
      "resend_after": 60
   }
}
```

رفتار الزامی:

- تطبیق مالکیت `phone` و `national_code` از منبع مورد اعتماد انجام شود.
- پاسخ phone ناموجود، national code اشتباه و user غیرفعال از نظر status، shape
  و زمان پاسخ قابل تفکیک نباشد؛ برای جلوگیری از user enumeration می‌توان
  challenge فریبنده با همان ساختار برگرداند.
- OTP دقیقاً ۵ رقم، یک‌بارمصرف و با عمر حداکثر ۱۲۰ ثانیه باشد.
- challenge حداقل ۱۲۸ بیت entropy داشته و فقط برای purpose
  `password-reset`، realm جاری و همان user معتبر باشد.
- ارسال OTP باید خارج از transaction دیتابیس و با timeout مشخص انجام شود.
- rate limit ترکیبی بر اساس phone، IP، device/client و کل سرویس اعمال شود.

## 2. تأیید OTP

```http
POST /api/metapod/v1/auth/password/forgot/verify
```

Request:

```json
{
   "challenge_id": "opaque-random-value",
   "otp": "12345"
}
```

Response `200`:

```json
{
   "success": true,
   "requestId": "01JBASEEXAMPLE",
   "error": null,
   "error_code": null,
   "code": 200,
   "data": {
      "reset_token": "opaque-one-time-reset-token",
      "expires_in": 300
   }
}
```

رفتار الزامی:

- `otp` دقیقاً ۵ رقم باشد.
- حداکثر ۵ تلاش ناموفق برای هر challenge مجاز باشد؛ سپس challenge باطل شود.
- در موفقیت، challenge و OTP به شکل atomic مصرف شوند و replay پاسخ `401` دهد.
- `reset_token` حداقل ۱۲۸ بیت entropy، حداکثر ۳۰۰ ثانیه عمر، یک‌بارمصرف و فقط
  برای تغییر رمز همان user معتبر باشد.
- `reset_token` access token نیست و نباید برای هیچ API دیگری پذیرفته شود.
- OTP یا reset token هرگز plaintext ذخیره یا log نشود؛ hash/HMAC با TTL
  استفاده شود.

## 3. ارسال مجدد OTP

```http
POST /api/metapod/v1/auth/password/forgot/resend
```

Request:

```json
{
   "challenge_id": "opaque-random-value"
}
```

Response `200`:

```json
{
   "success": true,
   "requestId": "01JBASEEXAMPLE",
   "error": null,
   "error_code": null,
   "code": 200,
   "data": {
      "expires_in": 120,
      "resend_after": 60
   }
}
```

رفتار الزامی:

- cooldown حداقل ۶۰ ثانیه و حداکثر ۳ resend برای هر challenge اعمال شود.
- OTP قبلی بلافاصله باطل و attempt counter برای OTP جدید reset شود.
- resend چهارم challenge را باطل کند و شروع مجدد فلو لازم باشد.
- در cooldown پاسخ `429` همراه `Retry-After` و
  `AUTH_OTP_RESEND_TOO_SOON` برگردد.
- resend نباید password یا national code دریافت کند.

## 4. ثبت رمز عبور جدید

```http
POST /api/metapod/v1/auth/password/forgot/reset
```

Request:

```json
{
   "reset_token": "opaque-one-time-reset-token",
   "password": "A-New-Strong-Password-123!"
}
```

Response `200`:

```json
{
   "success": true,
   "requestId": "01JBASEEXAMPLE",
   "error": null,
   "error_code": null,
   "code": 200,
   "data": null
}
```

رفتار الزامی:

- policy رمز عبور باید در Metapod/identity provider منبع واحد حقیقت باشد و
  حداقل طول ۸ را enforce کند. جزئیات policy باید به frontend اعلام شود تا
  validation دو سمت یکسان بماند.
- رمز جدید با رمزهای ممنوع/لو‌رفته و password history سازمان بررسی شود.
- پس از تغییر موفق، `reset_token` به شکل atomic مصرف شود.
- تمام access tokenها، refresh tokenها و sessionهای قبلی user revoke شوند.
- endpoint هیچ access token یا refresh token جدیدی برنگرداند؛ کاربر باید با
  username و password جدید دوباره login کند.
- اجرای دوباره با همان reset token باید `401 AUTH_RESET_TOKEN_INVALID` دهد.

## Status و error codeهای لازم

| HTTP  | `error_code`                    | کاربرد                                   |
| ----- | ------------------------------- | ---------------------------------------- |
| `401` | `AUTH_PASSWORD_RESET_INVALID`   | challenge/OTP نامعتبر، منقضی یا مصرف‌شده |
| `401` | `AUTH_RESET_TOKEN_INVALID`      | reset token نامعتبر، منقضی یا مصرف‌شده   |
| `422` | `AUTH_PAYLOAD_INVALID`          | payload یا format نامعتبر                |
| `422` | `AUTH_PASSWORD_POLICY_FAILED`   | رمز جدید policy را رعایت نمی‌کند         |
| `429` | `AUTH_OTP_RESEND_TOO_SOON`      | cooldown فعال است                        |
| `429` | `AUTH_OTP_ATTEMPTS_EXCEEDED`    | سقف تلاش یا rate limit رد شده است        |
| `502` | `AUTH_IDENTITY_PROVIDER_FAILED` | پاسخ نامعتبر dependency                  |
| `503` | `AUTH_OTP_PROVIDER_UNAVAILABLE` | سرویس OTP موقتاً در دسترس نیست           |
| `504` | `AUTH_DEPENDENCY_TIMEOUT`       | timeout سرویس بیرونی                     |

پیام و status برای user ناموجود و identity mismatch باید یکسان باشد. raw error
سرویس OTP، Shahkar یا Keycloak نباید به caller نشت کند.

## الزامات production

- تمام endpointها فقط از APISIX/BFF یا شبکه خصوصی authenticated قابل دسترس
  باشند؛ مسیر admin با مسیر عمومی auth جدا باشد.
- `Cache-Control: no-store` و `Pragma: no-cache` روی همه پاسخ‌ها تنظیم شود.
- ورودی‌ها strict validation، محدودیت اندازه body و رد fieldهای اضافه داشته
  باشند.
- عملیات mutation در برابر duplicate/retry امن باشد؛ مصرف token atomic باشد.
- request ID ورودی propagate و در پاسخ برگردانده شود.
- audit eventهای start، verify success/failure، lockout، resend، reset و revoke
  ثبت شوند؛ phone به‌صورت mask/hash و هیچ password، OTP، challenge یا token در
  log ثبت نشود.
- metricهای rate/error/duration با label محدود و بدون PII منتشر شوند.
- `OTP_DEBUG_LOG` در production اجباری خاموش باشد.
- secretهای encryption قابلیت rotation داشته باشند و داده‌های active هنگام
  rotation قابل migration/خواندن باشند.

## Acceptance criteria

- happy path چهارمرحله‌ای کامل شود و login با password جدید موفق باشد.
- password قدیمی بعد از reset رد شود.
- همه sessionها و refresh tokenهای قبل از reset رد شوند.
- OTP اشتباه، OTP replay، challenge منقضی و reset-token replay رد شوند.
- OTP قبلی بعد از resend رد و OTP جدید پذیرفته شود.
- cooldown و سقف resend/attempt با `429` و `Retry-After` کار کند.
- responseهای user ناموجود و identity mismatch قابل تفکیک نباشند.
- هیچ endpoint این فلو `Authorization` header مطالبه نکند.
- هیچ secret یا PII خام در log و telemetry ظاهر نشود.

فایل‌های تست مستقیم:

- `metapod-password-reset.postman_collection.json`
- `metapod-password-reset.postman_environment.json`

## اجرای Postman

1. هر دو فایل collection و environment را import کنید.
2. environment با نام `Metapod Password Reset - Local` را انتخاب کنید.
3. `base_url` را آدرس مستقیم Metapod قرار دهید؛ مقدار نباید به
   `/api/metapod/v1` ختم شود چون collection این prefix را اضافه می‌کند.
4. متغیرهای `reset_phone`، `reset_national_code`، `reset_otp`،
   `new_password` و `second_new_password` را مقداردهی کنید.
5. folder شماره `00` را مرحله‌به‌مرحله اجرا کنید. بعد از Start، OTP واقعی را
   از provider یا محیط تست امن در `reset_otp` قرار دهید و سپس Verify را اجرا
   کنید.
6. در folder شماره `01`، درخواست Resend بلافاصله باید `429` بدهد. برای بررسی
   مسیر موفق، پس از `resend_after` همان request را دوباره اجرا کنید.
7. folder شماره `02` مقاومت در برابر enumeration و strict validation را بررسی
   می‌کند.

متغیرهای challenge و reset token توسط test scriptها خودکار در environment
ذخیره می‌شوند. environment exportشده حاوی secret واقعی نیست و فایل پرشده نباید
commit یا برای افراد دیگر ارسال شود. در production برای به‌دست‌آوردن OTP از
log استفاده نکنید؛ `OTP_DEBUG_LOG` فقط در محیط تست ایزوله قابل استفاده است.
