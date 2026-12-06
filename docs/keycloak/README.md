# Keycloak boundary

این workspace هیچ اتصال مستقیم به Keycloak ندارد. به‌خصوص
`metabase-control-portal` نه client، نه realm، نه redirect URI، نه SDK و نه flow
ورود Keycloak دارد.

## مرزبندی نهایی

```text
metabase-control-portal -> metabase-control -> MongoDB control_users

portal-shell -> metabase-control -> APISIX -> Metapod -> identity provider
```

- احراز هویت Control Portal کاملاً داخلی و با کاربران دیتابیسی
  `super-admin/admin/editor/viewer` انجام می‌شود.
- Super Admin اولیه با API/UI یک‌بارمصرف داخلی ساخته می‌شود. setup فقط روی
  collection خالی فعال است و هیچ bootstrap credentialای وارد env نمی‌شود.
- مسیرهای `/api/auth/control/*` و `/api/admin/*` باید فقط از شبکه داخلی قابل
  دسترس باشند.
- فقط flowهای کاربران نهایی `portal-shell` به Metapod می‌رسند. اگر Metapod در
  پیاده‌سازی داخلی خود از Keycloak استفاده کند، پیکربندی و lifecycle آن کاملاً
  متعلق به تیم Metapod/Identity است و قراردادی با این repository ندارد.

## مجوزهای داخلی Control Portal

مجوزها در `metabase-control` از role دیتابیسی استخراج می‌شوند و از payload ورود
کاربر دریافت نمی‌شوند:

| Role          | Permissions                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------- |
| `super-admin` | همه مجوزها به‌همراه `users.read`, `users.manage`                                             |
| `admin`       | `admin.manage`, `users.read`, `pages.read`, `pages.write`, `widgets.write`, `intent.publish` |
| `editor`      | `pages.read`, `pages.write`, `widgets.write`, `intent.publish`                               |
| `viewer`      | `pages.read`                                                                                 |

در نتیجه برای Control Portal هیچ resource، scope، policy، group یا roleای در
Keycloak نباید ساخته شود. enforcement همچنان روی endpointهای backend انجام
می‌شود و مخفی‌کردن دکمه در frontend فقط برای UX است.

## مسئولیت تیم عملیات

تنظیمات لازم در
[`metabase-control.production.env.example`](../operations/metabase-control.production.env.example)
آمده است. Secretها باید خارج از Git نگهداری، دوره‌ای rotate و دسترسی مسیرهای
Control در APISIX نیز با allowlist شبکه داخلی محدود شوند.
