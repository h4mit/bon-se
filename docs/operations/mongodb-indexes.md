# ایندکس‌های MongoDB بن سه در Production

## خلاصه

- سرویس `bon3-control` در Production با `autoIndex: false` اجرا می‌شود و
  خودش هیچ ایندکسی نمی‌سازد. ساخت و نگه‌داری ایندکس‌ها با تیم دیتابیس است.
- ۵۶ ایندکس روی ۲۱ کالکشن لازم است: ۲۱ ایندکس P0 (یک TTL و ۲۰ unique) که
  درستی داده به آن‌ها وابسته است و ۳۵ ایندکس P1 برای کارایی.

- سه پاک‌سازی لازم است: کالکشن اشتباه `authsessions` و دو ایندکس unique قدیمی
  روی `userentities` که ساخت کاربر جدید را خراب می‌کنند.
- هیچ تغییری شکل اسناد را عوض نمی‌کند و migration داده لازم نیست. همه فرمان‌های
  این سند روی MongoDB 7.0 و دیتابیسی با شکل Production آزمایش شده‌اند و اجرای
  دوباره آن‌ها تغییری ایجاد نمی‌کند.

## تغییرات درخواستی

| #   | تغییر                                                            | کالکشن                | اولویت | دلیل                                                                                                                                                                |
| --- | ---------------------------------------------------------------- | --------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ۱   | ساخت ایندکس TTL `purgeAt_1` با `expireAfterSeconds: 0`           | `authsessionentities` | P0     | نشست‌های منقضی که توکن رمزشده Keycloak دارند هرگز پاک نمی‌شوند.                                                                                                     |
| ۲   | ساخت ۲۰ ایندکس unique پس از چک داده تکراری                       | ۱۷ کالکشن             | P0     | سرویس یکتایی نشست، coordination حذف، پورتال، release ویجت، سرویس، منو، RouteMeta و موبایل اپراتور را فرض می‌کند؛ بدون ایندکس، درخواست هم‌زمان رکورد تکراری می‌سازد. |
| ۳   | حذف ایندکس‌های `keycloakSubject_1` و `username_1` اگر وجود دارند | `userentities`        | P0     | unique و غیر sparse روی فیلدهایی که دیگر نوشته نمی‌شوند؛ هر کاربر بدون این فیلدها null می‌گیرد و ساخت کاربر دوم با duplicate key رد می‌شود (در dev دیده شده).       |
| ۴   | ساخت ۳۵ ایندکس غیر unique                                        | ۱۴ کالکشن             | P1     | کارایی جست‌وجوهای پرتکرار (پورتال، دامنه، ویجت، سرویس، دارایی فایل و audit مدیریتی).                                                                                |
| ۵   | حذف کالکشن اگر خالی است                                          | `authsessions`        | P1     | اسکریپت قدیمی TTL را اشتباهی روی این کالکشن ساخته بود؛ سرویس از آن استفاده نمی‌کند.                                                                                 |
| ۶   | حذف کالکشن پس از backup (اختیاری)                                | `proxyentities`       | P2     | سرویس دیگر آن را نمی‌خواند.                                                                                                                                         |
| ۷   | نگه‌داشتن یا حذف `control_users_role_active`                     | `control_users`       | P2     | در مدل تعریف نشده ولی runbook قبلی آن را می‌ساخت؛ بی‌ضرر است.                                                                                                       |

## چرا این ایندکس‌ها لازم‌اند

- **پاک‌شدن نشست (TTL):** هر نشست زمان `purgeAt` دارد. با ایندکس TTL، MongoDB
  نشست‌های گذشته را حدوداً هر ۶۰ ثانیه پاک می‌کند. بدون آن، توکن‌های رمزشده
  کاربران برای همیشه در دیتابیس می‌مانند.
- **یکتایی:** سرویس پیش از نوشتن، وجود رکورد را بررسی می‌کند، ولی دو درخواست
  هم‌زمان هر دو از این بررسی رد می‌شوند. فقط ایندکس unique جلوی رکورد تکراری
  (مثلاً دو پورتال با یک نام یا دو نشست با یک `sessionId`) را می‌گیرد.
- **یک Super Admin:** ایندکس partial unique روی `control_users.role` با شرط
  `role: 'super-admin'` فقط یک Super Admin را مجاز می‌کند.
- **کارایی:** بقیه ایندکس‌ها جست‌وجوهایی را پوشش می‌دهند که در هر درخواست
  پورتال یا پنل اجرا می‌شوند.

## کالکشن‌ها

| کالکشن                                                    | محتوا                                              | ایندکس‌های اصلی و دلیل                                                                    |
| --------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `authsessionentities`                                     | نشست کاربران پورتال، شامل توکن‌های رمزشده Keycloak | TTL `purgeAt`؛ unique `sessionId`؛ `(userId, active)` برای ابطال نشست‌ها                  |
| `userentities`                                            | کاربر پورتال (هویت Keycloak، نقش، سطح KYC)         | unique sparse `identitySubject`؛ `phone` و `email` برای جست‌وجو                           |
| `portal_user_themes`                                      | تم انتخابی هر کاربر در هر پورتال                   | unique `(userId, portalName)`                                                             |
| `control_users`                                           | اپراتورهای پنل کنترل                               | unique `phone`؛ partial unique برای یک `super-admin`                                      |
| `portalentities`                                          | پورتال، برندینگ و صفحات (زیرسند `pages`)           | unique `portalName`؛ `domains` برای تشخیص پورتال از دامنه                                 |
| `routemetaentities`                                       | متادیتای SEO هر صفحه و زبان                        | unique `(portalName, lang, pageName)`                                                     |
| `servicecategoryentities`                                 | دسته‌ها و آیتم‌های منوی خدمات                      | unique `(portalName, key)`؛ `(portalName, order)` برای ترتیب                              |
| `widgetbindingentities`                                   | اتصال ویجت به خدمت در هر پورتال                    | unique `(portalName, widgetId)`                                                           |
| `channelentities`                                         | کانال‌های web، pwa، android و ios                  | unique `channel`                                                                          |
| `widgetreleaseentities`                                   | انتشار ویجت‌ها (باندل، SRI، کانال)                 | unique `(widgetId, version)`؛ `(widgetId, channel, createdAt)` برای انتخاب نسخه           |
| `widgetversionentities`                                   | نسخه پین‌شده هر ویجت                               | unique `widgetId`                                                                         |
| `servicecontractentities`                                 | قرارداد سرویس (متدها، ویجت‌های مالک)               | unique `serviceKey`؛ `(microserviceKey, status)` برای مجوز پراکسی                         |
| `reference_coordination`                                  | وضعیت هماهنگی حذف page/widget                      | unique `key`؛ مرز write-conflict مشترک writer و delete                                    |
| `microserviceentities`                                    | مقصد سرویس‌ها (URL و پورت)                         | unique `key`                                                                              |
| `object_assets`                                           | رجیستری دارایی‌های باکت خصوصی S3                   | unique `assetId`، `refId` (partial) و `upstreamRequestId`؛ `(status, purpose, createdAt)` |
| `cacheentryentities`                                      | کش رندر                                            | unique `key`                                                                              |
| `versionentities`                                         | نسخه اجزا                                          | unique `name`                                                                             |
| `analyticsentities`، `intententities`، `errorlogentities` | رویدادها و لاگ‌ها                                  | ایندکس‌های ساده جست‌وجو؛ فعلاً TTL ندارند                                                 |
| `administrative_audits`                                   | سابقه حداقلی عملیات مدیریتی                        | actor، action، target و portal همراه زمان؛ فاقد phone و payload آزاد                      |

## اجرا

ترتیب پیشنهادی در یک پنجره کم‌ترافیک، با کاربری که اجازه ساخت ایندکس دارد
(کاربر سرویس فقط read/write دارد):

1. backup و restore point.
2. چک داده تکراری (بخش ۱). اگر خروجی گروه تکراری نشان داد، تا هماهنگی با تیم
   پلتفرم ایندکس unique ساخته نشود؛ داده تکراری را تیم پلتفرم بررسی و اصلاح
   می‌کند.
3. پاک‌سازی (بخش ۲)، ساخت P0 (بخش ۳) و ساخت P1 (بخش ۴) در یک session
   `mongosh` روی دیتابیس سرویس.
4. بررسی نتیجه (بخش ۵).

فرمان‌ها idempotent هستند. ایندکسی که با همین key و گزینه‌ها ولی نام دیگری
وجود دارد (مثلاً `control_users_phone_unique`) معادل است و با پیام `exists` رد
می‌شود؛ هر خطای دیگر اجرا را متوقف می‌کند.

### ۱. چک داده تکراری

خروجی فقط تعداد گروه‌های تکراری است؛ مقدارها ممکن است داده شخصی (موبایل) باشند.

```js
const uniqueIndexes = [
   { c: 'servicecontractentities', key: { serviceKey: 1 } },
   { c: 'reference_coordination', key: { key: 1 } },
   { c: 'widgetreleaseentities', key: { widgetId: 1, version: 1 } },
   { c: 'widgetversionentities', key: { widgetId: 1 } },
   { c: 'object_assets', key: { assetId: 1 } },
   { c: 'object_assets', key: { refId: 1 }, partial: { refId: { $type: 'string' } } },
   { c: 'object_assets', key: { upstreamRequestId: 1 } },
   { c: 'cacheentryentities', key: { key: 1 } },
   { c: 'microserviceentities', key: { key: 1 } },
   { c: 'channelentities', key: { channel: 1 } },
   { c: 'portalentities', key: { portalName: 1 } },
   { c: 'routemetaentities', key: { portalName: 1, lang: 1, pageName: 1 } },
   { c: 'servicecategoryentities', key: { portalName: 1, key: 1 } },
   { c: 'widgetbindingentities', key: { portalName: 1, widgetId: 1 } },
   { c: 'versionentities', key: { name: 1 } },
   { c: 'authsessionentities', key: { sessionId: 1 } },
   { c: 'control_users', key: { phone: 1 } },
   { c: 'control_users', key: { role: 1 }, partial: { role: 'super-admin' } },
   { c: 'portal_user_themes', key: { userId: 1, portalName: 1 } },
   { c: 'userentities', key: { identitySubject: 1 }, sparse: true }
];
for (const { c, key, partial, sparse } of uniqueIndexes) {
   const match = { ...(partial ?? {}) };
   if (sparse) Object.keys(key).forEach(field => (match[field] = { $exists: true }));
   const groupId = Object.fromEntries(Object.keys(key).map((field, i) => [`k${i}`, `$${field}`]));
   const [result] = db
      .getCollection(c)
      .aggregate([{ $match: match }, { $group: { _id: groupId, n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }, { $count: 'groups' }], { allowDiskUse: true })
      .toArray();
   print(`${c} ${JSON.stringify(key)}: ${result ? result.groups + ' duplicate groups' : 'ok'}`);
}
```

### ۲. پاک‌سازی

```js
if (db.getCollectionNames().includes('authsessions')) {
   if (db.authsessions.countDocuments({}) === 0) db.authsessions.drop();
   else print('authsessions is not empty: review before dropping');
}
for (const name of ['keycloakSubject_1', 'username_1']) {
   if (db.userentities.getIndexes().some(index => index.name === name)) db.userentities.dropIndex(name);
}
```

### ۳. ایندکس‌های P0 (TTL و unique)

```js
function ensureIndex(collection, key, options) {
   try {
      db.getCollection(collection).createIndex(key, options);
      print(`ok      ${collection}.${options.name}`);
   } catch (error) {
      // 85: the same index already exists under another name, which is equivalent.
      if (error.code !== 85) throw error;
      print(`exists  ${collection}.${options.name} (under another name)`);
   }
}

ensureIndex('authsessionentities', { purgeAt: 1 }, { expireAfterSeconds: 0, name: 'purgeAt_1' });
ensureIndex('servicecontractentities', { serviceKey: 1 }, { unique: true, name: 'serviceKey_1' });
ensureIndex('reference_coordination', { key: 1 }, { unique: true, name: 'key_1' });
ensureIndex('widgetreleaseentities', { widgetId: 1, version: 1 }, { unique: true, name: 'widgetId_1_version_1' });
ensureIndex('widgetversionentities', { widgetId: 1 }, { unique: true, name: 'widgetId_1' });
ensureIndex('object_assets', { assetId: 1 }, { name: 'object_assets_asset_id_unique', unique: true });
ensureIndex('object_assets', { refId: 1 }, { name: 'object_assets_ref_id_unique', unique: true, partialFilterExpression: { refId: { $type: 'string' } } });
ensureIndex('object_assets', { upstreamRequestId: 1 }, { name: 'object_assets_upstream_request_id_unique', unique: true });
ensureIndex('cacheentryentities', { key: 1 }, { unique: true, name: 'key_1' });
ensureIndex('microserviceentities', { key: 1 }, { unique: true, name: 'key_1' });
ensureIndex('channelentities', { channel: 1 }, { unique: true, name: 'channel_1' });
ensureIndex('portalentities', { portalName: 1 }, { unique: true, name: 'portalName_1' });
ensureIndex('routemetaentities', { portalName: 1, lang: 1, pageName: 1 }, { unique: true, name: 'portalName_1_lang_1_pageName_1' });
ensureIndex('servicecategoryentities', { portalName: 1, key: 1 }, { unique: true, name: 'portalName_1_key_1' });
ensureIndex('widgetbindingentities', { portalName: 1, widgetId: 1 }, { unique: true, name: 'portalName_1_widgetId_1' });
ensureIndex('versionentities', { name: 1 }, { unique: true, name: 'name_1' });
ensureIndex('authsessionentities', { sessionId: 1 }, { unique: true, name: 'sessionId_1' });
ensureIndex('control_users', { phone: 1 }, { unique: true, name: 'phone_1' });
ensureIndex('control_users', { role: 1 }, { name: 'control_users_single_super_admin', unique: true, partialFilterExpression: { role: 'super-admin' } });
ensureIndex('portal_user_themes', { userId: 1, portalName: 1 }, { unique: true, name: 'portal_user_theme_owner_unique' });
ensureIndex('userentities', { identitySubject: 1 }, { unique: true, sparse: true, name: 'identitySubject_1' });
```

### ۴. ایندکس‌های P1

````js
ensureIndex('servicecontractentities', {microserviceKey: 1}, {name: 'microserviceKey_1'});
ensureIndex('servicecontractentities', {microserviceKey: 1, status: 1}, {name: 'microserviceKey_1_status_1'});
ensureIndex('widgetreleaseentities', {widgetId: 1}, {name: 'widgetId_1'});
ensureIndex('widgetreleaseentities', {version: 1}, {name: 'version_1'});
ensureIndex('widgetreleaseentities', {kind: 1}, {name: 'kind_1'});
ensureIndex('widgetreleaseentities', {widgetId: 1, channel: 1, createdAt: -1}, {name: 'widgetId_1_channel_1_createdAt_-1'});
ensureIndex('object_assets', {status: 1, purpose: 1, createdAt: -1}, {name: 'object_assets_status_purpose_created_at'});
ensureIndex('analyticsentities', {portal: 1}, {name: 'portal_1'});
ensureIndex('analyticsentities', {page: 1}, {name: 'page_1'});
ensureIndex('analyticsentities', {action: 1}, {name: 'action_1'});
ensureIndex('intententities', {action: 1}, {name: 'action_1'});
ensureIndex('intententities', {source: 1}, {name: 'source_1'});
ensureIndex('portalentities', {portalName: 1, 'pages.pageName': 1}, {name: 'portalName_1_pages.pageName_1'});
ensureIndex('portalentities', {domains: 1}, {name: 'domains_1'});
ensureIndex('routemetaentities', {portalName: 1}, {name: 'portalName_1'});
ensureIndex('servicecategoryentities', {portalName: 1}, {name: 'portalName_1'});
ensureIndex('servicecategoryentities', {key: 1}, {name: 'key_1'});
ensureIndex('servicecategoryentities', {'services.key': 1}, {name: 'services.key_1'});
ensureIndex('servicecategoryentities', {portalName: 1, order: 1}, {name: 'portalName_1_order_1'});
ensureIndex('widgetbindingentities', {portalName: 1}, {name: 'portalName_1'});
ensureIndex('widgetbindingentities', {widgetId: 1}, {name: 'widgetId_1'});
ensureIndex('errorlogentities', {code: 1}, {name: 'code_1'});
ensureIndex('administrative_audits', {actorId: 1, createdAt: -1}, {name: 'actorId_1_createdAt_-1'});
ensureIndex('administrative_audits', {action: 1, createdAt: -1}, {name: 'action_1_createdAt_-1'});
ensureIndex('administrative_audits', {targetType: 1, targetId: 1, createdAt: -1}, {name: 'targetType_1_targetId_1_createdAt_-1'});
ensureIndex('administrative_audits', {portalName: 1, createdAt: -1}, {name: 'portalName_1_createdAt_-1'});
ensureIndex('authsessionentities', {userId: 1}, {name: 'userId_1'});
ensureIndex('authsessionentities', {portalName: 1}, {name: 'portalName_1'});
ensureIndex('authsessionentities', {active: 1}, {name: 'active_1'});
ensureIndex('authsessionentities', {authorizationHydrated: 1}, {name: 'authorizationHydrated_1'});
ensureIndex('authsessionentities', {userId: 1, active: 1}, {name: 'userId_1_active_1'});
ensureIndex('control_users', {role: 1}, {name: 'role_1'});
ensureIndex('control_users', {active: 1}, {name: 'active_1'});
ensureIndex('userentities', {phone: 1}, {name: 'phone_1'});
ensureIndex('userentities', {email: 1}, {name: 'email_1'});```

### ۵. بررسی

```js
for (const c of db.getCollectionNames().sort()) {
   print(`${c}: ${db.getCollection(c).getIndexes().map(index => index.name).join(', ')}`);
}
````

- فهرست هر کالکشن با جدول «فهرست کامل ایندکس‌ها» یکی باشد (ایندکس معادل با
  نام دیگر قابل قبول است).
- یک نشست آزمایشی با `purgeAt` گذشته ظرف حدود یک دقیقه پاک شود.
- ساخت عمدی یک رکورد تکراری (مثلاً پورتال با `portalName` موجود) با `E11000`
  رد شود.

## فهرست کامل ایندکس‌ها

نام ایندکس‌هایی که نام صریح ندارند، نام پیش‌فرض MongoDB است.

| کالکشن                    | نام ایندکس                                 | key                                                 | گزینه‌ها                                                                  | اولویت |
| ------------------------- | ------------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------- | ------ |
| `servicecontractentities` | `serviceKey_1`                             | `{"serviceKey": 1}`                                 | `unique: true`                                                            | P0     |
| `reference_coordination`  | `key_1`                                    | `{"key": 1}`                                        | `unique: true`                                                            | P0     |
| `administrative_audits`   | `actorId_1_createdAt_-1`                   | `{"actorId": 1, "createdAt": -1}`                   | —                                                                         | P1     |
| `administrative_audits`   | `action_1_createdAt_-1`                    | `{"action": 1, "createdAt": -1}`                    | —                                                                         | P1     |
| `administrative_audits`   | `targetType_1_targetId_1_createdAt_-1`     | `{"targetType": 1, "targetId": 1, "createdAt": -1}` | —                                                                         | P1     |
| `administrative_audits`   | `portalName_1_createdAt_-1`                | `{"portalName": 1, "createdAt": -1}`                | —                                                                         | P1     |
| `servicecontractentities` | `microserviceKey_1`                        | `{"microserviceKey": 1}`                            | —                                                                         | P1     |
| `servicecontractentities` | `microserviceKey_1_status_1`               | `{"microserviceKey": 1, "status": 1}`               | —                                                                         | P1     |
| `widgetreleaseentities`   | `widgetId_1`                               | `{"widgetId": 1}`                                   | —                                                                         | P1     |
| `widgetreleaseentities`   | `version_1`                                | `{"version": 1}`                                    | —                                                                         | P1     |
| `widgetreleaseentities`   | `kind_1`                                   | `{"kind": 1}`                                       | —                                                                         | P1     |
| `widgetreleaseentities`   | `widgetId_1_version_1`                     | `{"widgetId": 1, "version": 1}`                     | `unique: true`                                                            | P0     |
| `widgetreleaseentities`   | `widgetId_1_channel_1_createdAt_-1`        | `{"widgetId": 1, "channel": 1, "createdAt": -1}`    | —                                                                         | P1     |
| `widgetversionentities`   | `widgetId_1`                               | `{"widgetId": 1}`                                   | `unique: true`                                                            | P0     |
| `object_assets`           | `object_assets_asset_id_unique`            | `{"assetId": 1}`                                    | `unique: true`                                                            | P0     |
| `object_assets`           | `object_assets_ref_id_unique`              | `{"refId": 1}`                                      | `unique: true`, `partialFilterExpression: {"refId": {"$type": "string"}}` | P0     |
| `object_assets`           | `object_assets_upstream_request_id_unique` | `{"upstreamRequestId": 1}`                          | `unique: true`                                                            | P0     |
| `object_assets`           | `object_assets_status_purpose_created_at`  | `{"status": 1, "purpose": 1, "createdAt": -1}`      | —                                                                         | P1     |
| `cacheentryentities`      | `key_1`                                    | `{"key": 1}`                                        | `unique: true`                                                            | P0     |
| `microserviceentities`    | `key_1`                                    | `{"key": 1}`                                        | `unique: true`                                                            | P0     |
| `analyticsentities`       | `portal_1`                                 | `{"portal": 1}`                                     | —                                                                         | P1     |
| `analyticsentities`       | `page_1`                                   | `{"page": 1}`                                       | —                                                                         | P1     |
| `analyticsentities`       | `action_1`                                 | `{"action": 1}`                                     | —                                                                         | P1     |
| `channelentities`         | `channel_1`                                | `{"channel": 1}`                                    | `unique: true`                                                            | P0     |
| `intententities`          | `action_1`                                 | `{"action": 1}`                                     | —                                                                         | P1     |
| `intententities`          | `source_1`                                 | `{"source": 1}`                                     | —                                                                         | P1     |
| `portalentities`          | `portalName_1`                             | `{"portalName": 1}`                                 | `unique: true`                                                            | P0     |
| `portalentities`          | `portalName_1_pages.pageName_1`            | `{"portalName": 1, "pages.pageName": 1}`            | —                                                                         | P1     |
| `portalentities`          | `domains_1`                                | `{"domains": 1}`                                    | —                                                                         | P1     |
| `routemetaentities`       | `portalName_1`                             | `{"portalName": 1}`                                 | —                                                                         | P1     |
| `routemetaentities`       | `portalName_1_lang_1_pageName_1`           | `{"portalName": 1, "lang": 1, "pageName": 1}`       | `unique: true`                                                            | P0     |
| `servicecategoryentities` | `portalName_1`                             | `{"portalName": 1}`                                 | —                                                                         | P1     |
| `servicecategoryentities` | `key_1`                                    | `{"key": 1}`                                        | —                                                                         | P1     |
| `servicecategoryentities` | `services.key_1`                           | `{"services.key": 1}`                               | —                                                                         | P1     |
| `servicecategoryentities` | `portalName_1_key_1`                       | `{"portalName": 1, "key": 1}`                       | `unique: true`                                                            | P0     |
| `servicecategoryentities` | `portalName_1_order_1`                     | `{"portalName": 1, "order": 1}`                     | —                                                                         | P1     |
| `widgetbindingentities`   | `portalName_1`                             | `{"portalName": 1}`                                 | —                                                                         | P1     |
| `widgetbindingentities`   | `widgetId_1`                               | `{"widgetId": 1}`                                   | —                                                                         | P1     |
| `widgetbindingentities`   | `portalName_1_widgetId_1`                  | `{"portalName": 1, "widgetId": 1}`                  | `unique: true`                                                            | P0     |
| `errorlogentities`        | `code_1`                                   | `{"code": 1}`                                       | —                                                                         | P1     |
| `versionentities`         | `name_1`                                   | `{"name": 1}`                                       | `unique: true`                                                            | P0     |
| `authsessionentities`     | `userId_1`                                 | `{"userId": 1}`                                     | —                                                                         | P1     |
| `authsessionentities`     | `sessionId_1`                              | `{"sessionId": 1}`                                  | `unique: true`                                                            | P0     |
| `authsessionentities`     | `portalName_1`                             | `{"portalName": 1}`                                 | —                                                                         | P1     |
| `authsessionentities`     | `active_1`                                 | `{"active": 1}`                                     | —                                                                         | P1     |
| `authsessionentities`     | `authorizationHydrated_1`                  | `{"authorizationHydrated": 1}`                      | —                                                                         | P1     |
| `authsessionentities`     | `userId_1_active_1`                        | `{"userId": 1, "active": 1}`                        | —                                                                         | P1     |
| `authsessionentities`     | `purgeAt_1`                                | `{"purgeAt": 1}`                                    | `expireAfterSeconds: 0`                                                   | P0     |
| `control_users`           | `phone_1`                                  | `{"phone": 1}`                                      | `unique: true`                                                            | P0     |
| `control_users`           | `role_1`                                   | `{"role": 1}`                                       | —                                                                         | P1     |
| `control_users`           | `active_1`                                 | `{"active": 1}`                                     | —                                                                         | P1     |
| `control_users`           | `control_users_single_super_admin`         | `{"role": 1}`                                       | `unique: true`, `partialFilterExpression: {"role": "super-admin"}`        | P0     |
| `portal_user_themes`      | `portal_user_theme_owner_unique`           | `{"userId": 1, "portalName": 1}`                    | `unique: true`                                                            | P0     |
| `userentities`            | `identitySubject_1`                        | `{"identitySubject": 1}`                            | `unique: true`, `sparse: true`                                            | P0     |
| `userentities`            | `phone_1`                                  | `{"phone": 1}`                                      | —                                                                         | P1     |
| `userentities`            | `email_1`                                  | `{"email": 1}`                                      | —                                                                         | P1     |

| `control_users` دو ایندکس روی `{ role: 1 }` دارد: یکی ساده و یکی partial unique |
| با نام `control_users_single_super_admin`. MongoDB این دو را به‌دلیل |
| `partialFilterExpression` متفاوت جداگانه نگه می‌دارد. |

## تغییر ایندکس در releaseهای بعد

هر release که ایندکسی را اضافه، حذف یا تغییر می‌دهد، در یادداشت release اعلام
و همین سند هم‌زمان به‌روز می‌شود تا تیم دیتابیس پیش از استقرار آن را اعمال کند.

## Communications indexes and transaction prerequisite

Five additional indexes on two new collections are required before enabling communications (three unique correctness indexes and two query indexes). MongoDB must support multi-document transactions through a replica set or sharded deployment. These additions do not alter existing documents or introduce startup business seeds. The database team owns creation in production; application autoIndex stays disabled.

```javascript
db.portal_communication_counters.createIndex({ portalName: 1, userId: 1 }, { unique: true, name: 'communication_counter_owner' });
db.portal_communications.createIndex({ portalName: 1, userId: 1, cursor: 1 }, { unique: true, name: 'communication_owner_cursor' });
db.portal_communications.createIndex({ portalName: 1, userId: 1, idempotencyKey: 1 }, { unique: true, name: 'communication_idempotency' });
db.portal_communications.createIndex({ published: 1, _id: 1 }, { name: 'communication_outbox' });
db.portal_communications.createIndex({ portalName: 1, userId: 1, type: 1, cursor: 1 }, { name: 'communication_history' });
```

The user reference in these collections is the string representation of the internal ObjectId. Do not add TTL or purge records/counters during rollback: they define history, replay and idempotency. These five index definitions were exercised in the disposable replica-set integration test; production execution remains a database-team operation. See [communications operations](communications.md).
