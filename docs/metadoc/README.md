# یکپارچه‌سازی Metadoc و ثبت دارایی‌ها

این سند قرارداد اجرایی `metabase-control` با Metadoc v1 را مطابق OpenAPI تحویلی
توضیح می‌دهد. مسیر مالکیت داده به شکل زیر است:

```text
browser -> metabase-control -> Metadoc -> object storage
                         \-> MongoDB object_assets
```

مرورگر هیچ‌وقت Metadoc یا object storage را مستقیم صدا نمی‌زند. آدرس bucket،
credentialهای MinIO/S3 و URLهای presigned نیز وارد بن سه نمی‌شوند.

## قرارداد استفاده‌شده

آپلودهای service-to-service فقط از endpointهای admin استفاده می‌کنند:

| نوع                               | endpoint                          |
| --------------------------------- | --------------------------------- |
| JPEG/PNG/WebP                     | `POST /v1/admin/images/upload`    |
| سایر فایل‌ها، SVG و artifact ویجت | `POST /v1/admin/files/upload`     |
| دریافت تصویر                      | `GET /v1/images/download/{refId}` |
| دریافت فایل                       | `GET /v1/files/download/{refId}`  |

در multipart فقط فیلد binary با نام `file` ارسال می‌شود. هدرهای upload:

```http
X-API-Key: <METADOC_API_KEY>
X-Request-ID: <uuid>
X-Accept-Language: fa
Accept: application/json
```

`X-API-Key` فقط در backend و فقط برای admin upload ارسال می‌شود. downloadهای
OpenAPI فعلی security requirement ندارند، بنابراین کلید روی آن‌ها فرستاده
نمی‌شود. اگر قرارداد Metadoc برای download احراز هویت اضافه کرد، OpenAPI و این
adapter باید هم‌زمان version شوند.

دانلود مستقیم media متعلق به سرویس‌های business نیز فقط از دو مسیر محدود BFF
زیر عبور می‌کند. این routeها عمومی‌اند و `Authorization` یا token نشست را به
Metadoc ارسال نمی‌کنند؛ سایر routeهای service proxy همچنان احراز هویت می‌شوند:

```http
GET /api/metadoc/{version}/images/download/{refId}
GET /api/metadoc/{version}/files/download/{refId}
```

پاسخ upload معتبر:

```json
{
   "requestId": "01JBASEEXAMPLE",
   "code": 201,
   "success": true,
   "error": null,
   "data": {
      "refId": "AAAAAAAAAAEAAAAAAAAAAQ",
      "createdAt": "2026-08-15T08:00:00.000Z",
      "updatedAt": "2026-08-15T08:00:00.000Z"
   }
}
```

`success=true`، `data.refId` و `data.createdAt` اجباری‌اند. پاسخ JSON با سقف
مستقل خوانده و validate می‌شود و body خطای upstream در پاسخ یا log منتشر
نمی‌شود.

## registry داخلی MongoDB

پس از upload، لینک موقت ذخیره نمی‌شود. collection به نام `object_assets` این
اطلاعات را نگه می‌دارد:

- `assetId`: UUID پایدار داخلی که portal/widget و URL عمومی بن سه نگه می‌دارند؛
- `refId`: شناسه opaque متعلق به Metadoc؛
- `kind`: یکی از `image` یا `file`؛
- `purpose`: مالکیت منطقی مانند portal logo، page icon یا widget release؛
- نام sanitize‌شده، MIME، اندازه و SHA-256 فایل؛
- `status`: یکی از `uploading`, `active`, `failed`, `unreferenced`؛
- request ID ارسالی، request ID پاسخ و timestampهای پاسخ Metadoc.

روند upload ابتدا رکورد `uploading` را می‌سازد، سپس تماس شبکه را انجام می‌دهد و
در پایان آن را `active` می‌کند. transaction دیتابیس در زمان تماس شبکه باز
نمی‌ماند. در خطا رکورد `failed` برای audit و reconciliation حفظ می‌شود.

دارایی‌های ثبت‌شده‌ی خود control-plane با `assetId` داخلی مصرف می‌شوند. مسیر
ثابت زیر `assetId` را در MongoDB resolve کرده و سپس Metadoc را صدا می‌زند:

```http
GET /api/assets/{assetId}
```

این endpoint هدرهای `Content-Type`, `Content-Disposition`, `ETag` (در صورت
وجود)، `nosniff` و cache immutable را اعمال می‌کند. SVG از file endpoint خوانده
می‌شود و CSP محدودکننده دارد.

## lifecycle و حذف

OpenAPI فعلی endpoint حذف ندارد. به همین دلیل حذف release فقط asset را در
MongoDB `unreferenced` می‌کند و بن سه هیچ درخواست ساختگی DELETE به Metadoc
نمی‌فرستد. دارایی unreferenced فعلاً قابل خواندن می‌ماند تا خرابی reference در
raceهای حذف ایجاد نشود.

برای cleanup فیزیکی production، تیم Metadoc باید یکی از این قراردادها را اضافه
کند:

1. admin delete idempotent بر اساس `refId` همراه با `X-API-Key`؛ یا
2. retention/garbage-collection upstream با API reconciliation و امکان بررسی
   وضعیت `refId`.

تا آن زمان purge خودکار `object_assets` یا فایل‌های upstream مجاز نیست.

## محدودیت‌ها و امنیت

- لوگو و آیکن صفحه در controller حداکثر 2 MiB هستند.
- آپلود آیکن صفحه، تصویر و `.lottie` را هر دو از endpoint فایل متاداک می‌فرستد؛ MIME ذخیره‌شدهٔ `.lottie` برابر `application/zip+dotlottie` است. این مسیر validator اختصاصی archive ندارد؛ MIME sniffing، اعتبارسنجی و اسکن محتوا باید در قرارداد Metadoc تضمین و روی محیط متصل تأیید شوند. قرارداد UI و API در [سند آیکن صفحه](../apps/page-icons.md) آمده است. پس‌زمینهٔ صفحه هم از endpoint فایل متاداک فرستاده می‌شود و SVG آن پیش از آپلود با validator امن‌بودن SVG بررسی می‌شود. لوگو و favicon از این رفتار استفاده نمی‌کنند.
- background صفحه حداکثر 5 MiB و artifact ویجت حداکثر 20 MiB است.
- هدف authentication bundle حداکثر 100 KiB است؛ build فعلاً فقط warning می‌دهد
  و سقف upload در `metabase-control` برابر 20 MiB است.
- `METADOC_MAX_UPLOAD_BYTES=31457280` سقف دفاعی نهایی adapter برای uploadهای
  عمومی است (۳۰ MiB).
- دانلود با `METADOC_MAX_READ_BYTES=31457280` (۳۰ MiB) و پاسخ JSON با
  `METADOC_MAX_METADATA_BYTES` محدود می‌شود.
- `METADOC_TIMEOUT_MS=300000` برای upload و read پنج دقیقه مهلت می‌دهد؛ تماس‌ها
  خودکار retry نمی‌شوند، چون upload غیر idempotent است.
- محدودیت endpoint همچنان مقدم است: لوگو/آیکن 2 MiB، background پنج MiB و
  artifact ویجت 20 MiB باقی می‌مانند.
- DNS، TLS، timeout، auth، rate limit، upstream status و invalid contract با
  error codeهای مستقل و request ID امن ثبت می‌شوند.
- API key، URL upstream، refId، فایل و response body در log قرار نمی‌گیرند.

## تنظیمات

```dotenv
METADOC_BASE_URL=https://metadoc.internal.example.com
METADOC_API_KEY=inject-from-secret-manager
METADOC_API_PREFIX=/v1
METADOC_TIMEOUT_MS=300000
METADOC_MAX_READ_BYTES=31457280
METADOC_MAX_UPLOAD_BYTES=31457280
METADOC_MAX_METADATA_BYTES=65536
```

زبان از هدر `X-Accept-Language` هر درخواست (`fa` یا `en`) گرفته می‌شود و در
نبود یا نامعتبر بودن آن fallback ثابت `fa` است؛ زبان در env نگهداری نمی‌شود.

در stage و production کلید API اجباری و حداقل 16 کاراکتر است. مقدار واقعی فقط
از secret manager تزریق می‌شود. `METADOC_API_PREFIX` فقط path است و URL مستقل
قبول نمی‌کند.

## migration و عملیات

قبل از rollout، تیم دیتابیس indexهای production را طبق
[ایندکس‌های MongoDB](../operations/mongodb-indexes.md) می‌سازد. indexهای این registry:

- unique روی `assetId`؛
- unique partial روی `refId`؛
- unique روی `upstreamRequestId`؛
- ترکیبی روی `status`, `purpose`, `createdAt`.

ترتیب rollout پیشنهادی: اجرای migration، deploy کد، smoke test آپلود image و
file، دریافت هر دو با asset proxy، بررسی trace با request ID، سپس فعال‌سازی
traffic. rollback کد database-destructive نیست و رکوردهای registry حفظ می‌شوند.

## موارد لازم از Metadoc برای سطح production کامل

- endpoint حذف/retention مشخص، به دلیل جلوگیری از orphan و رشد دائمی storage؛
- idempotency key یا lookup-by-request-id برای بازیابی نتیجه upload در crash
  بین دریافت پاسخ و ثبت `refId`؛
- اعلام صریح authentication download/link در OpenAPI؛
- سقف حجم، MIME sniffing، malware scan و وضعیت quarantine در قرارداد؛
- SLO، timeout مورد انتظار، rate-limit headers و policy نگهداری فایل؛
- endpoint health داخلی و trace propagation استاندارد.

فایل‌های Postman همین پوشه قرارداد مستقیم Metadoc را برای image/file upload،
download و link تست می‌کنند. هیچ test حذف وجود ندارد چون OpenAPI چنین endpointی
تعریف نکرده است.
