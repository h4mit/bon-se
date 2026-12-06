# گزارش پیاده‌سازی ذخیره امن اطلاعات امضا

## نتیجه

زیرساخت لازم در بن سه و widget-kit پیاده‌سازی شد. در اپ موبایل، ویجت فقط از
`widgetHost.execute` استفاده می‌کند؛ بن سه هویت ویجت و کاربر را بررسی می‌کند
و داده را در storage امن سیستم‌عامل نگه می‌دارد. هیچ ویجتی مستقیماً به Capacitor،
Android Keystore یا iOS Keychain دسترسی ندارد.

این تغییر قرارداد تازه‌ای کنار Host API نساخته است. چهار action اختیاری به همان
intent موجود اضافه شده‌اند؛ بنابراین ویجت‌هایی که به امضا نیاز ندارند هیچ تغییر
یا تنظیمی لازم ندارند.

## تغییرات بن سه

- چهار intent برای خواندن، نوشتن، حذف و پاک‌سازی داده اضافه شد:
  `device.storage.get`، `device.storage.set`، `device.storage.remove` و
  `device.storage.clear`.
- policy مرکزی مشخص می‌کند کدام release مالک یا فقط خواننده هر کلید است.
- فعلاً `widget-loan-*` مالک اطلاعات امضاست. `widget-digital-sign-*` نیز از قبل
  به‌عنوان مالک آینده پیش‌بینی شده تا انتقال مالکیت فقط با تغییر policy انجام شود.
- scope ذخیره‌سازی از tenant و شماره تلفن profile تأییدشده ساخته می‌شود؛ ویجت
  نمی‌تواند scope یا هویت کاربر را جعل کند.
- payload، کلید، مجوز release و سقف ۶۴ KiB در Host کنترل می‌شوند.
- logout، تعویض حساب یا خطای موقت session داده را حذف نمی‌کند؛ scope حساب دیگر
  به آن دسترسی ندارد و حذف فقط با درخواست صریح مالک انجام می‌شود.
- Android از AES-256-GCM و کلید غیرقابل‌خروج Android Keystore استفاده می‌کند.
- iOS داده را در Keychain با سیاست `AfterFirstUnlockThisDeviceOnly` ذخیره می‌کند.
- fallback به Local Storage، IndexedDB یا storage ناامن وجود ندارد.
- خطاها با کدهای ثابت و بدون ثبت certificate یا اطلاعات حساس برگردانده می‌شوند.

## تغییرات widget-kit

- نام actionها، type درخواست/پاسخ و سقف اندازه به قرارداد موجود
  `widgetHost` اضافه شد.
- کلیدهای تجاری و policy مالکیت عمداً وارد kit نشدند و فقط در بن سه باقی
  ماندند.
- تست قرارداد و راهنمای agent/developer به‌روزرسانی شد.
- این تغییر additive است و روی ویجت‌های بدون نیاز به storage اثری ندارد.

## وضعیت دسترسی فعلی

| داده                                    | مالک فعلی                                            | خواننده مستقل   |
| --------------------------------------- | ---------------------------------------------------- | --------------- |
| اطلاعات امضا (`digital_sign_state`)     | `widget-loan-*` و مالک آینده `widget-digital-sign-*` | هنوز تعیین نشده |
| اطلاعات سفته (`promissory_notes_state`) | `widget-loan-*`                                      | ندارد           |

برای اضافه‌کردن قرارداد، سفته یا هر ویجت مصرف‌کننده دیگر، release ID آن باید
صریحاً به فهرست `readers` کلید امضا اضافه شود. reader فقط `get` دارد و امکان
نوشتن، حذف یا clear ندارد.

## تست‌های انجام‌شده

- widget-kit: دو دور type-check، lint، ۸۴ تست واحد، Prettier، rule check و build
  تولیدی با موفقیت گذشت.
- widget-kit E2E: هر ۲۰ سناریو در Chromium، Firefox و WebKit گذشت.
- widget-kit Lighthouse: با exit code صفر تمام شد.
- بن سه: verify کامل، lint پروژه‌های درگیر، build قرارداد و Portal Shell،
  تست تنظیمات موبایل و ۲۵۸ تست مرتبط با موفقیت گذشت.
- کنترل امنیتی static برای ثبت پلاگین، Android Keystore/AES-GCM، iOS Keychain،
  محدودیت اندازه، نبود logging و یکسان‌بودن allowlist سه پلتفرم اضافه و اجرا شد.
- بن سه Lighthouse با exit code صفر تمام شد.

## محدودیت‌های محیط تست

- build واقعی Android انجام نشد، چون Android SDK روی این سیستم نصب/تنظیم نیست؛
  JDK موجود بود.
- build واقعی iOS روی Linux قابل اجرا نیست و باید در macOS/Xcode انجام شود.
- E2E پرتال قبل از شروع سناریوها به‌دلیل وجود کانتینر Docker قبلی با نام
  `metabase-mongo` متوقف شد. برای جلوگیری از حذف یا اختلال در داده کاربر، آن
  کانتینر دست‌کاری نشد.
- پیش از انتشار، سناریوهای `set -> kill app -> open -> get`، جداسازی دو حساب و
  باقی‌ماندن داده پس از logout/login باید روی دستگاه واقعی Android و iOS اجرا
  شوند.

## برنچ‌ها

- بن سه: `feat/widget-secure-storage-intents`
- widget-kit: `feat/native-widget-storage-contract`
