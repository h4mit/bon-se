# راهنمای استفاده از ذخیره امن در ویجت‌ها

## اصل استفاده

ویجت فقط با `widgetHost.execute` کار می‌کند و نباید Capacitor یا storage مرورگر
را صدا بزند. مقدار ذخیره‌شده یک string opaque است؛ برای داده ساخت‌یافته، مالک آن
را با `JSON.stringify` ذخیره و پس از دریافت با validation مناسب parse می‌کند.

این قابلیت فقط در channel موبایل و برای releaseهای مجاز فعال است. نبود Host،
session یا پلاگین native یک خطاست و fallback ندارد.

## ذخیره توسط ویجت مالک

```ts
import { WIDGET_STORAGE_ACTIONS, type WidgetStorageMutationResponse } from './widget-contract';

const [result] = await widgetHost.execute<WidgetStorageMutationResponse>({
   action: WIDGET_STORAGE_ACTIONS.set,
   payload: {
      key: 'digital_sign_state',
      value: JSON.stringify(signatureState)
   }
});

if (result?.success !== true) {
   // نمایش خطای قابل‌فهم در UI ویجت
}
```

مقدار UTF-8 نباید بیشتر از ۶۴ KiB باشد. فقط مالک مجاز می‌تواند `set` انجام دهد.

## دریافت توسط مالک یا مصرف‌کننده read-only

```ts
import { WIDGET_STORAGE_ACTIONS, type WidgetStorageValueResponse } from './widget-contract';

const [result] = await widgetHost.execute<WidgetStorageValueResponse>({
   action: WIDGET_STORAGE_ACTIONS.get,
   payload: { key: 'digital_sign_state' }
});

const signatureState = result?.value ? JSON.parse(result.value) : null;
```

کلید ناموجود `{ value: null }` برمی‌گرداند. مصرف‌کننده باید داده parse‌شده را
validate کند و فقط برای همان عملیات جاری در حافظه نگه دارد.

## حذف و پاک‌سازی توسط مالک

```ts
await widgetHost.execute({
   action: WIDGET_STORAGE_ACTIONS.remove,
   payload: { key: 'digital_sign_state' }
});

await widgetHost.execute({
   action: WIDGET_STORAGE_ACTIONS.clear,
   payload: {}
});
```

`remove` برای کلید ناموجود نیز موفق است. `clear` فقط کلیدهایی را حذف می‌کند که
caller مالک آن‌هاست؛ به داده‌های دیگر اپ دست نمی‌زند. ویجت read-only اجازه این
دو عملیات را ندارد.

## اضافه‌کردن یک ویجت مصرف‌کننده

1. نام versioned release ویجت، مانند `widget-contract-1.2.0`، مشخص شود.
2. تیم بن سه الگوی همان ویجت را در `readers` مربوط به
   `digital_sign_state` در policy مرکزی اضافه کند.
3. ویجت فقط action `device.storage.get` را استفاده کند.
4. تست شود که `set`، `remove` و `clear` برای آن release با خطای دسترسی رد می‌شوند.

بدون اضافه‌شدن به policy، صرف دانستن نام key هیچ دسترسی ایجاد نمی‌کند.

## انتقال مالکیت از Loan به Digital Sign

1. `widget-digital-sign-*` منتشر و روی نسخه موبایل دارای پلاگین تست شود.
2. نوشتن و خواندن همان `digital_sign_state` در ویجت جدید تأیید شود.
3. در policy، `widget-loan-*` از `owners` حذف و در صورت نیاز به `readers` منتقل
   شود.
4. release جدید Loan فقط `get` انجام دهد.

داده native و actionهای Host در این انتقال تغییر نمی‌کنند.

## خطاهای مهم

| code                              | اقدام پیشنهادی ویجت                                             |
| --------------------------------- | --------------------------------------------------------------- |
| `widget_storage_source_forbidden` | قابلیت برای این release/key مجاز نیست؛ با تیم بن سه هماهنگ شود. |
| `widget_storage_session_required` | کاربر باید session معتبر داشته باشد.                            |
| `widget_storage_host_unavailable` | قابلیت در این channel یا نسخه اپ موجود نیست.                    |
| `widget_storage_value_too_large`  | state کوچک‌تر شود؛ فایل یا تصویر کامل ذخیره نشود.               |
| `widget_storage_failed`           | خطای عمومی و قابل‌فهم نمایش داده شود؛ داده حساس log نشود.       |

ویجت نباید certificate، payload امضا، شماره کاربر یا متن خطای native را log کند.
