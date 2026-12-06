# بازیابی نام کاربری (فراموشی نام کاربری) — قرارداد Frontend

این سند برای تیم frontend ویجت احراز هویت بن سه و متاتی است. همه درخواست‌ها
به `bon3-control` (BFF) و با آدرس نسبی `/api` فرستاده می‌شوند، نه مستقیم
به Keycloak.

Postman: `docs/auth/portal-username-recovery.postman_collection.json`

> **مهم‌ترین نکته:** بعد از `verify` موفق، کاربر **باید به صفحه ورود (login)
> فرستاده شود**. نام کاربری عوض شده، Keycloak همه نشست‌های کاربر را باطل کرده و
> BFF cookieهای نشست را پاک کرده است. هیچ نشستی باز نیست؛ `GET /me` نزنید،
> به داشبورد نروید و صفحه را در همان حالت نگه ندارید.

## قواعد مشترک

- BFF کد پایدار و پیام محلی را برمی‌گرداند. متن `message` را به کاربر نشان دهید.
- Header ‏`X-Bon3-Portal` برای درخواست `forgot` لازم است. مقدار را از
  پورتال جاری بخوانید و hard-code نکنید. challenge پروژه را به خاطر می‌سپارد و
  `verify` این header را لازم ندارد.
- `challenge_id` هرگز به browser نمی‌رسد. BFF آن را در cookie ‏`HttpOnly`
  به نام `b3_username_forgot` (path: ‏`/api/auth/portal/username/forgot`) نگه
  می‌دارد. همه درخواست‌ها باید `withCredentials: true` باشند.
- envelope پاسخ‌ها مثل بقیه endpointهای auth است:

```json
{
   "success": true,
   "statusCode": 200,
   "message": { "fa": "...", "en": "..." },
   "data": {},
   "meta": {}
}
```

```json
{
   "success": false,
   "statusCode": 400,
   "code": "keycloak_request_rejected",
   "message": { "fa": "...", "en": "..." },
   "details": {},
   "meta": {}
}
```

## Flow

```text
[فرم موبایل] phone ──────────────► POST /api/auth/portal/username/forgot
                                       │  data = { expiresIn, otpLength, resendAfter }
                                       ▼
[فرم OTP + نام کاربری جدید] otp + username
                         ──────────► POST /api/auth/portal/username/forgot/verify
                                       │  data = { ok: true }
                                       ▼
           پیام موفقیت ← پاک کردن state محلی ← هدایت به صفحه ورود (login)
```

### ۱. شروع بازیابی

`POST /api/auth/portal/username/forgot` با header ‏`X-Bon3-Portal`

```json
{ "phone": "09121234567" }
```

قاعده Keycloak برای `phone`: ‏`^09[0-9]{9}$` (ارقام انگلیسی؛ ارقام فارسی را قبل از
ارسال تبدیل کنید). پروژه باید برای کلاینت BFF و بازیابی نام کاربری در realm فعال باشد.

پاسخ موفق (`200`):

```json
{ "expiresIn": 120, "otpLength": 5, "resendAfter": 30 }
```

| فیلد          | کار frontend                                                     |
| ------------- | ---------------------------------------------------------------- |
| `expiresIn`   | تایمر اعتبار کد (ثانیه). بعد از آن کد و challenge باطل است.      |
| `otpLength`   | تعداد خانه‌های ورودی OTP. ثابت فرض نکنید؛ از همین مقدار بخوانید. |
| `resendAfter` | دکمه «ارسال مجدد» را تا این تعداد ثانیه غیرفعال نگه دارید.       |

**ضد شناسایی کاربر (anti-enumeration):** Keycloak برای شماره‌ای که حسابی ندارد یا
به چند حساب وصل است هم دقیقاً همین پاسخ موفق را می‌دهد. پس هیچ‌وقت پیام «این شماره
ثبت نشده» نشان ندهید؛ متن مناسب: «اگر حسابی با این شماره وجود داشته باشد، کد
تأیید پیامک می‌شود.» Keycloak نام کاربری فعلی را هم هرگز برنمی‌گرداند.

**ارسال مجدد:** endpoint جداگانه ندارد. بعد از `resendAfter` همین درخواست ۱ را
با همان `phone` دوباره بفرستید. challenge قبلی جایگزین می‌شود و کد قبلی دیگر
معتبر نیست؛ تایمرها را با پاسخ جدید از نو شروع کنید.

### ۲. تأیید OTP و ثبت نام کاربری جدید

`POST /api/auth/portal/username/forgot/verify`

```json
{ "otp": "12345", "username": "new.username" }
```

- `otp`: کد پیامک‌شده با طول `otpLength`.
- `username`: نام کاربری **جدید** (قاعده Keycloak: ۳ تا ۱۲۸ کاراکتر، فقط حروف
  لاتین، رقم و علامت‌های `._@-`). در فرم «نام کاربری جدید» برچسب بزنید، نه
  «نام کاربری».

پاسخ موفق (`200`):

```json
{ "ok": true }
```

**بعد از پاسخ موفق، frontend دقیقاً این کارها را انجام دهد:**

1. پیام موفقیت نشان دهد: «نام کاربری با موفقیت تغییر کرد. با نام کاربری جدید
   وارد شوید.»
2. هر state محلی کاربر/نشست (store، cache پروفایل، فرم‌ها) را پاک کند.
3. کاربر را به **صفحه ورود (login)** پورتال جاری هدایت کند. (اختیاری: فیلد نام
   کاربری فرم ورود را با `username` جدید پر کنید؛ رمز عبور تغییری نکرده است.)
4. `GET /api/auth/portal/me` یا `refresh` نزند و به داشبورد/صفحه قبلی برنگردد.
   اگر کاربر قبلاً در همین مرورگر وارد بوده، آن نشست هم باطل شده است.

ورود بعدی مثل همیشه است: `POST /api/auth/portal/start` با نام کاربری جدید و
همان رمز قبلی، سپس OTP.

در صورت خطا نشست دست نمی‌خورد و کاربر روی همین فرم می‌ماند.

## خطاها

`message` محلی پاسخ BFF را نشان دهید.

| `code`                                                                   | HTTP      | منبع | معنا و رفتار پیشنهادی                                                   |
| ------------------------------------------------------------------------ | --------- | ---- | ----------------------------------------------------------------------- |
| `keycloak_auth_failed`                                                   | 401       | BFF  | کد نادرست یا چالش نامعتبر است.                                          |
| `keycloak_request_rejected`                                              | 400       | BFF  | ورودی معتبر نیست.                                                       |
| `keycloak_auth_conflict`                                                 | 409       | BFF  | نام کاربری انتخابی در دسترس نیست.                                       |
| `missing_username_forgot_challenge`                                      | 401       | BFF  | cookie بازیابی نیست یا منقضی شده (مرحله ۱ انجام نشده)؛ برگشت به مرحله ۱ |
| `invalid_username_forgot_challenge`                                      | 401       | BFF  | cookie دست‌کاری شده یا قابل خواندن نیست؛ برگشت به مرحله ۱               |
| `auth_rate_limited`                                                      | 429       | BFF  | تلاش زیاد؛ به header ‏`Retry-After` (ثانیه) احترام بگذارید              |
| `keycloak_timeout` / `keycloak_unavailable` / `keycloak_upstream_failed` | 504 / 502 | BFF  | Keycloak در دسترس نیست؛ «بعداً تلاش کنید»                                |

## نگاشت به Keycloak (برای اطلاع)

| Browser → BFF                                                       | BFF → Keycloak                                                                |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `POST /api/auth/portal/username/forgot` با `phone`                  | `POST /bon3/auth/username/forgot` با `project`, `phone`                       |
| `POST /api/auth/portal/username/forgot/verify` با `otp`, `username` | `POST /bon3/auth/username/forgot/verify` با `challenge_id`, `otp`, `username` |
