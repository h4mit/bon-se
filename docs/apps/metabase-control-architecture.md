# معماری `metabase-control`

سند canonical معماری کل سامانه در [معماری بن سه](../architecture/README.md) قرار دارد. این فایل فقط boundary داخلی backend را توضیح می‌دهد.

## ماژول‌ها

| Module                  | مسئولیت                                                                       |
| ----------------------- | ----------------------------------------------------------------------------- |
| `AuthModule`            | control/portal authentication، session، cookie، CSRF، guard و user management |
| `PortalModule`          | portal catalog، page/layout، menu، channel، service category و runtime schema |
| `WidgetsModule`         | widget release، widget version و service contract                             |
| `ServiceRegistryModule` | microservice (مقصد proxy) و render cache (مشترک portal/proxy/admin)           |
| `ProxyModule`           | proxy request، route resolution از microservice و قرارداد سرویس               |
| `AdministrationModule`  | endpointهای admin، مدیریت یکپارچه سرویس (`/admin/services`) و orchestration   |
| `ObservabilityModule`   | request context، response/error mapping، logging و health/readiness           |
| `SharedModule`          | adapterهای زیرساختی مانند Redis cache و Metadoc object storage                |

## جهت dependency

```text
HTTP controller
  -> application service / facade
  -> repository or integration adapter
  -> MongoDB / Redis / Metapod / Metadoc / upstream service
```

- Controller نباید business workflow چندمرحله‌ای را پیاده کند.
- Repository نباید response HTTP یا UI message بسازد.
- Adapter بیرونی نباید raw upstream error را نشت دهد.
- orchestration چند repository در facade/service قرار می‌گیرد.
- `forwardRef()` راه‌حل پیش‌فرض cycle نیست؛ boundary باید اصلاح شود.
- هر repository یک abstract class (`x.repository.ts`) است و پیاده‌سازی Mongoose آن `XRepositoryImpl` در `x.repository.impl.ts` با `useClass` bind می‌شود؛ مصرف‌کننده فقط abstraction را inject می‌کند.
- ساختار پوشه‌ها: feature → پوشه‌های نوع (`controller/`، `service/`، `repository/`، `dto/`، `policy/`، `helper/`، `spec/`، ...)؛ جزئیات در [Backend structure](metabase-control-backend.md).

## Contractها

- DTOهای transport با `class-validator` در feature backend قرار دارند.
- contractهای framework-free در `libs/control/contracts` قرار دارند.
- validatorهای pure و shared در `libs/control/validators` قرار دارند.
- Mongoose schema/document هرگز API contract عمومی نیست.

## Persistence

هر feature فقط modelهای متعلق به خودش را با `MongooseModule.forFeature` ثبت می‌کند. startup business data seed نمی‌کند. در production `autoIndex=false` است و indexها با migration کنترل‌شده ساخته می‌شوند.

## External adapters

| Adapter | قاعده                                                                                 |
| ------- | ------------------------------------------------------------------------------------- |
| Metapod | فقط server-to-server، timeout و error code پایدار، بدون token در log                  |
| Metadoc | تنها مسیر object storage؛ بدون credential یا SDK مستقیم MinIO/S3                      |
| Proxy   | مقصد فقط از Service Registry، timeout، response-size limit و حذف headerهای hop-by-hop |
| Redis   | cache/state موقت، bounded TTL و invalidation مشخص                                     |

## Error model

Expected failure به `ApplicationError` یا exception transport مناسب تبدیل می‌شود
و global filter envelope استاندارد دو‌زبانه همراه `requestId` می‌سازد. خطای
business سرویس‌های proxied پیام اصلی معتبر و code/request ID امن upstream را حفظ
می‌کند. log خطا `requestId`/`traceId` و snapshot محدود و redacted از query/body را
دارد؛ password، token، cookie، OTP، PII، اطلاعات بانکی، فایل و upstream body خام
در response، log یا span قرار نمی‌گیرند.

## Verification

```bash
pnpm exec nx lint metabase-control
pnpm exec nx test metabase-control
pnpm exec nx build metabase-control --configuration=production --skip-nx-cache
pnpm exec nx acceptance metabase-control
```

Acceptance نیازمند dependencyهای environment مقصد است و جای unit test را نمی‌گیرد.
