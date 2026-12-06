# ذخیره‌سازی امن state ویجت در اپ موبایل

## هدف و invariant

Remote widget هیچ پلاگین Capacitor یا API بومی را مستقیم صدا نمی‌زند. در channel
وب، storage متعلق به خود widget است؛ در Android و iOS، widget فقط intentهای
Host API v1 را می‌فرستد و Portal Shell هویت release و کاربر جاری را خودش به
عملیات بومی متصل می‌کند. نبود session، Host یا پلاگین native خطاست و هیچ fallback
به IndexedDB، Local Storage یا storage ناامن ندارد.

```text
remote widget
  -> widgetHost.execute
  -> mounted release sourceServiceId
  -> IntentBus + storage policy
  -> verified PortalAuthService profile
  -> Capacitor WidgetSecureStorage
  -> Android Keystore / iOS Keychain
```

مقدار برای Host و native یک string opaque است؛ parse یا migration محتوای JSON
بر عهده widget مالک می‌ماند. certificate، refId، scope و value لاگ نمی‌شوند.

## قرارداد Host API

| action                  | payload                          | اولین نتیجه                 |
| ----------------------- | -------------------------------- | --------------------------- |
| `device.storage.get`    | `{ key: string }`                | `{ value: string \| null }` |
| `device.storage.set`    | `{ key: string, value: string }` | `{ success: true }`         |
| `device.storage.remove` | `{ key: string }`                | `{ success: true }`         |
| `device.storage.clear`  | `{}`                             | `{ success: true }`         |

payload با field اضافه، key ناشناخته یا value غیر string رد می‌شود. سقف value
بر حسب UTF-8 برابر 64 KiB است. `get` کلید ناموجود `null` و `remove` کلید ناموجود
موفقیت برمی‌گرداند. `clear` فقط کلیدهایی را حذف می‌کند که caller مالک آن‌هاست؛
هیچ primitive برای پاک‌کردن کل storage اپ وجود ندارد.

## policy مالکیت

policy در
`libs/platform/widget-contracts/src/lib/policy/storage.policy.ts` منبع واحد مجوز است
و release ID باید versioned باشد.

| key                      | مالک فعلی                                 | مصرف‌کننده read-only |
| ------------------------ | ----------------------------------------- | -------------------- |
| `digital_sign_state`     | `widget-loan-*` و `widget-digital-sign-*` | فعلاً ندارد          |
| `promissory_notes_state` | `widget-loan-*`                           | ندارد                |

`widget-loan-*` موقتاً مالک state امضاست تا widget مستقل ساخته شود. در rollout
ویجت امضا، ابتدا `widget-digital-sign-*` منتشر و تست می‌شود؛ سپس الگوی Loan از
`owners` به `readers` منتقل می‌شود. قرارداد intent، داده native و widgetهای
مصرف‌کننده در این انتقال تغییر نمی‌کنند.

## scope و lifecycle

scope از `portal tenant + phone` در profile تأییدشده BFF ساخته و فقط داخل Host
به native داده می‌شود؛ widget نمی‌تواند scope ارسال کند. native ترکیب scope و
key را SHA-256 می‌کند، پس شناسه کاربر یا نام داده در کلید persistence دیده
نمی‌شود. logout، تعویض حساب یا خطای موقت session داده را خودکار حذف نمی‌کند؛
scope حساب دیگر به آن دسترسی ندارد و حذف فقط با intentهای `remove` یا `clear`
مالک انجام می‌شود.

Android مقدار را با AES-256-GCM رمز می‌کند؛ کلید غیرقابل‌خروج در Android
Keystore است و ciphertext با یک commit اتمیک در SharedPreferences خصوصی نوشته
می‌شود. iOS مقدار را به‌عنوان Generic Password در Keychain با
`AfterFirstUnlockThisDeviceOnly` ذخیره می‌کند. `SecItemUpdate`/`SecItemAdd` write
را انجام می‌دهند. هر دو implementation key و اندازه را دوباره در native validate
می‌کنند.

## خطاها

| code                              | معنی                                |
| --------------------------------- | ----------------------------------- |
| `widget_storage_invalid_request`  | payload با contract یکی نیست        |
| `widget_storage_source_forbidden` | release برای action/key مجاز نیست   |
| `widget_storage_session_required` | profile تأییدشده وجود ندارد         |
| `widget_storage_host_unavailable` | channel native یا plugin موجود نیست |
| `widget_storage_value_too_large`  | value از 64 KiB بیشتر است           |
| `widget_storage_invalid_response` | پاسخ native shape معتبر ندارد       |
| `widget_storage_failed`           | Keychain/Keystore یا I/O شکست خورده |

خطا reject می‌شود؛ `{ success: false }` برای failure واقعی استفاده نمی‌شود.

## rollout و پذیرش

باینری Android/iOS دارای `WidgetSecureStorage` باید پیش از widget نیازمند intent
منتشر شود. rollback شامل بازگرداندن widget قبلی است؛ plugin بومی می‌تواند باقی
بماند. پذیرش روی دستگاه واقعی هر دو پورتال و هر دو زبان:

- `set -> kill -> open -> get` با certificate واقعی و بزرگ؛
- `remove -> get(null)` و حذف idempotent؛
- رد widget، key، payload و value غیرمجاز یا بزرگ؛
- جداسازی دو حساب و باقی‌ماندن داده پس از logout/login؛
- `clear` بدون حذف داده biometric، receipt یا سایر pluginها؛
- خرابی Keychain/Keystore به‌صورت reject و بدون log داده؛
- انتقال policy به `widget-digital-sign-*` و read-only شدن Loan.
