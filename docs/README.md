# راهنمای مستندات بن سه

`README.md` اصلی repository در root نقطه شروع پروژه است. بقیه مستندات و همه READMEهای تخصصی باید زیر `docs/` نگهداری شوند؛ در `apps/`، `libs/` یا `tools/` README جداگانه نسازید.

## شروع سریع

1. معرفی، ساختار و commandها: [`README.md`](../README.md)
2. معماری و مرزهای اعتماد: [`architecture/README.md`](architecture/README.md)
3. محیط‌ها و عملیات: [`operations/README.md`](operations/README.md)
4. کارهای باقی‌مانده: [`roadmap.md`](roadmap.md)
5. قواعد توسعه و review: [`engineering/agent-guidelines.md`](engineering/agent-guidelines.md)

## تاریخچهٔ گفتگوهای پروژه

درخواست‌ها، تصمیم‌ها و نتایج آزمون‌های این جلسه در [گفتگوی ۶ و ۷ دسامبر ۲۰۲۶ دربارهٔ راه‌اندازی، سیستم طراحی و ویجت ورود](engineering/2026-12-06-bon3-workspace-chat.md) ثبت شده‌اند. ادامهٔ همین گفتگو را به ترتیب زمان به همان فایل اضافه کنید.

## Applicationها

| موضوع                      | سند                                                                      |
| -------------------------- | ------------------------------------------------------------------------ |
| Control API architecture   | [`apps/bon3-control-architecture.md`](apps/bon3-control-architecture.md) |
| Control API implementation | [`apps/bon3-control-backend.md`](apps/bon3-control-backend.md)           |
| Control Portal             | [`apps/bon3-control-portal.md`](apps/bon3-control-portal.md)             |

## قراردادهای دامنه

| دامنه                             | سند canonical                                                                    | artifact تست                                                               |
| --------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Portal/Control authentication     | [`auth/authentication-authorization.md`](auth/authentication-authorization.md)   | Postman داخلی در [`auth/`](auth/)                                          |
| آیکن صفحه و نوار پایین            | [`apps/page-icons.md`](apps/page-icons.md)                                       | Swagger داخلی Control؛ Postman اختصاصی ندارد                               |
| بازیابی رمز پورتال با Keycloak    | [قرارداد ورود و بازیابی رمز](auth/authentication-authorization.md)               | [آزمون یکپارچهٔ realm](../tools/keycloak/spec/realm-integration.mjs)       |
| ذخیره‌سازی خصوصی S3 و مهاجرت فایل | [راهنمای ذخیره‌سازی و مهاجرت](metadoc/README.md)                                 | [آزمون کپی و تطبیق فایل](../tools/release/migrate-metadoc-assets.test.mjs) |
| Widget build/release              | [`widget/widget-kit.md`](widget/widget-kit.md)                                   | validatorهای template                                                      |
| Angular widget template           | [`widget/angular-routing-template.md`](widget/angular-routing-template.md)       | test/build template                                                        |
| Native widget secure storage      | [`architecture/widget-secure-storage.md`](architecture/widget-secure-storage.md) | Android/iOS + Host intent tests                                            |

## Packageها و tooling

| موضوع                        | سند                                                            |
| ---------------------------- | -------------------------------------------------------------- |
| Catalog پروژه‌ها و commandها | [`packages/README.md`](packages/README.md)                     |
| Widget contracts             | [`packages/widget-contracts.md`](packages/widget-contracts.md) |
| Widget runtime               | [`packages/widget-runtime.md`](packages/widget-runtime.md)     |
| Capacitor SPM package        | [`mobile/capapp-spm.md`](mobile/capapp-spm.md)                 |

## عملیات

| سند                                                                  | کاربرد                                                       |
| -------------------------------------------------------------------- | ------------------------------------------------------------ |
| [`operations/README.md`](operations/README.md)                       | production handbook، security، backup، monitoring و rollback |
| [`operations/image-handoff.md`](operations/image-handoff.md)         | build/push imageها و نیازهای MongoDB، Redis و gateway        |
| [`operations/environments.md`](operations/environments.md)           | تفاوت development/stage/production و promotion               |
| [`operations/build-size-report.md`](operations/build-size-report.md) | baseline اندازه artifact و budgetها                          |
| `operations/*.env.example`                                           | نام و شکل configuration؛ بدون secret واقعی                   |

## مالکیت و به‌روزرسانی

- تغییر endpoint یا auth flow باید سند auth و Postman مرتبط را در همان PR تغییر دهد.
- تغییر object-storage adapter باید قرارداد دسترسی به S3 و نگاشت خطاهای BFF را به‌روزرسانی کند.
- تغییر widget artifact contract باید widget-kit، validator و release example را هم‌زمان تغییر دهد.
- تغییر architecture/boundary باید این index، `AGENTS.md` و skill پروژه را بررسی کند.
- roadmap تنها محل وضعیت آینده است؛ `README.md` ریشه باید وضعیت موجود را توصیف کند.
- generated locale یا Swagger snapshot جای contract human-readable را نمی‌گیرد.
