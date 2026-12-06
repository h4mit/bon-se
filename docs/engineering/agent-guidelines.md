# Engineering and Agent Guidelines

این سند workflow اجرایی توسعه‌دهنده و coding agent را تعریف می‌کند. `AGENTS.md` خلاصه الزام‌آور repository است و این فایل جزئیات تصمیم‌گیری را توضیح می‌دهد.

## ۱. قبل از تغییر

1. درخواست را به رفتار قابل تست تبدیل کنید.
2. `git status` را بخوانید و تغییرات موجود کاربر را حفظ کنید.
3. project/target/dependency را با Nx کشف کنید؛ از روی path حدس نزنید.
4. مسیر کامل request را trace کنید:

```text
Angular route/component
  -> client/interceptor
  -> Nest guard/pipe/controller
  -> service/facade
  -> repository/adapter
  -> external service or persistence
  -> error/response mapping
```

5. invariant، contract و trust boundary را قبل از edit مشخص کنید.

## ۲. Skill routing

- برای هر تغییر معنادار این workspace ابتدا `bon3-workspace-engineer` را بخوانید.
- برای Angular از `angular-developer` و reference مرتبط استفاده کنید.
- برای NestJS از `nestjs-software-engineer` استفاده کنید.
- برای project graph/target از `nx-workspace` استفاده کنید.
- برای scaffold یا حذف/ایجاد project از `nx-generate` استفاده کنید.

Skill جای inspection repository را نمی‌گیرد؛ هر ادعا باید با code/graph فعلی تطبیق داده شود.

## ۳. Angular 22

- Inline Angular component templates and styles are forbidden, including test components. Use adjacent `.html` and `.scss` files via `templateUrl` and `styleUrl`/`styleUrls`; ESLint reports inline metadata as an error.

- standalone، zoneless و signal-first باقی بماند.
- state writable در service/component private و خروجی readonly باشد.
- state مشتق‌شده با `computed`/`linkedSignal` ساخته شود؛ `effect` فقط side effect است.
- `inject()`، built-in control flow و lazy route استفاده شود.
- `ChangeDetectionStrategy.OnPush` پیش‌فرض Angular 22 است ولی روی هر component صریح نوشته شود (lint اجباری می‌کند)؛ `ChangeDetectionStrategy.Eager` استفاده نشود و فیلد معمولی‌ای که template می‌خواند signal شود.
- `HttpClient` با backend پیش‌فرض `fetch` کار می‌کند؛ `withXhr()` فقط برای upload progress.
- TypeScript 6 با `strict` و `esModuleInterop`؛ deprecationها با `ignoreDeprecations` پنهان نشوند.
- `HttpClient` و interceptor host برای `/api` استفاده شود؛ widget client دوباره envelope/error/credential layer نسازد.
- textها از localization رسمی و message key بیایند؛ `fa` RTL و `en` LTR است.
- دسترسی UI باید با permission backend هم‌تراز باشد اما جای backend guard را نگیرد.
- DOM API و asset loader باید SSR/CSR assumption را صریح نگه دارد؛ Portal Shell فعلاً CSR است.
- اجزای Lit در کتابخانهٔ طراحی Bon3 تعریف می‌شوند و از adapterهای Angular یا runtime ویجت مصرف می‌شوند.

- componentها کوچک و مستقل بمانند: template حداکثر ۱۵۰ خط، class حداکثر ۲۵۰ خط و بدون بالا بردن budget استایل. وضعیت‌ها (خالی/خطا/بارگذاری)، dialogها، pickerها و SVGها component جدا باشند. فرم‌های چندبخشی یک `FormGroup` در والد دارند و هر بخش کسب‌وکار یک component فرزند است که با `ControlContainer` و `formGroupName` به همان فرم وصل می‌شود؛ اعتبارسنجی و submit در والد می‌ماند. این قاعده در review تسک‌های تیم هم بررسی می‌شود.

## ۴. NestJS 11

- global validation سخت‌گیرانه حفظ شود؛ DTO field اضافه باید رد شود.
- controller thin، service/facade مالک use case و repository مالک persistence باشد.
- Mongoose document به‌عنوان API contract export نشود.
- integration بیرونی پشت adapter با timeout، size limit و error mapping باشد.
- retry فقط bounded و idempotent؛ transaction دیتابیس در طول network call باز نماند.
- خطای expected به code پایدار تبدیل شود؛ stack/upstream detail به client نشت نکند.
- secret/PII در log ممنوع؛ request ID و نام dependency لازم است.
- startup business seed ممنوع؛ migration برای index/schema operational استفاده شود.
- `forwardRef()` درمان پیش‌فرض cycle نیست؛ orchestration مشترک را به facade/composition root منتقل کنید.

## ۴.۱. Native mobile

- تمام کد application بومی Android با Kotlin نوشته می‌شود. Java جدید یا توسعه فایل Java موجود ممنوع است؛ اگر feature یک implementation قدیمی Java را لمس کند، همان بخش در همان تغییر به Kotlin مهاجرت می‌کند. resource XML مجاز است.
- تمام UI بومی iOS با SwiftUI ساخته می‌شود. screen، state و reusable view با UIKit یا storyboard ساخته نشود. UIKit فقط در حد boundary اجباری lifecycle/Capacitor مجاز است و باید محتوای SwiftUI را host کند.
- این قواعد برای production، test، example، generator و templateهای ابزار موبایل یکسان‌اند تا sync یا scaffold دوباره Java یا UIKit UI تولید نکند.

## ۵. Auth و امنیت

- Control auth و Portal auth را با هم ادغام نکنید.
- ورود کاربر پورتال با `username/password` است؛ ثبت‌نام `username`
  و `phone` را جداگانه می‌فرستد. ورود داخلی Control Portal همچنان
  `phone/password` است.
- OTP پنج رقم است مگر contract نسخه‌دار بعدی تغییر کند.
- challenge/token browser-visible ممنوع است.
- `/me` بعد از login و جدا از verify اجرا می‌شود.
- پورتال بدون auth widget public است.
- portal/domain/channel از context معتبر می‌شود؛ header client مرز اعتماد نیست.
- CSRF، CORS، cookie flags، IP allowlist و proxy trust هنگام تغییر auth/network دوباره بررسی شوند.
- authorization در backend fail-closed و با permission است.

## ۶. Widget و artifact

- production widget مستقل از این repository است.
- host integration فقط contract browser-level و versioned است.
- authentication release به portal assign می‌شود؛ content release به page slot.
- localized auth release سه artifact دارد. هدف production آن `100 KiB` است و
  upload فعلاً تا 20 MiB پذیرفته می‌شود.
- imageهای auth داخل bundle هستند؛ object جداگانه برای آن‌ها نسازید.
- Angular/RxJS/Bon3 elements را در feature bundle duplicate نکنید.
- SRI، URL deduplication، custom-element verification و cleanup را حفظ کنید.
- widget فقط `/api` یا host-provided API را صدا می‌زند.

## ۷. Persistence و integration

- MongoDB source of truth control plane است.
- Redis cache/state موقت است و باید invalidation روشن داشته باشد.
- objectها فقط از S3 عبور می‌کنند.
- هویت Portal فقط از Keycloak می‌آید.
- direct PostgreSQL/Kafka/Elastic integration اضافه نکنید مگر تصمیم معماری جدید تصویب شود.

## ۸. تست و verification

حداقل gate برای هر پروژه affected:

```bash
pnpm exec nx lint <project>
pnpm exec nx test <project>
pnpm exec nx build <project> --configuration=production --skip-nx-cache
```

سناریوهای لازم را متناسب با تغییر انتخاب کنید:

- success، empty و validation boundary؛
- unauthenticated/unauthorized/cross-portal؛
- timeout، unavailable و malformed upstream؛
- duplicate/retry/idempotency؛
- cleanup و rollback؛
- localization و RTL/LTR؛
- widget multi-instance، SRI و bundle size.

اگر Nx خروجی خطا را مخفی کرد، همان tool زیرین فقط برای diagnostic اجرا شود، سپس gate نهایی دوباره از Nx اجرا شود.

## ۹. مستندات و contract

- تغییر API: Swagger example، سند canonical دامنه زیر `docs/` و Postman در صورت وجود؛
- تغییر env: validator، compose، سه env example و operations docs؛
- تغییر architecture: architecture doc، AGENTS و skill؛
- تغییر roadmap: فقط `docs/roadmap.md`؛
- generated file فقط با command رسمی و همراه منبع آن تغییر کند.
- `README.md` کامل پروژه در root نگهداری می‌شود؛ همه READMEهای دیگر باید زیر `docs/` باشند.

## ۱۰. Git و handoff

- تغییرات unrelated کاربر را revert یا stage نکنید.
- conflict را با حفظ intent هر دو branch حل کنید و test قرارداد دو طرف را اجرا کنید.
- commitها task-based و conventional باشند.
- push فقط با درخواست صریح کاربر انجام شود.
- گزارش نهایی شامل رفتار، فایل‌ها، verification و ریسک باقی‌مانده باشد.

## ۱۱. Definition of Done

کار زمانی تمام است که:

- رفتار خواسته‌شده پیاده و failure path آن روشن باشد؛
- contract frontend/backend هم‌خوان باشد؛
- lint/test/build متناسب پاس باشد؛
- security/logging impact بررسی شده باشد؛
- docs و exampleها stale نشده باشند؛
- migration/rollout/rollback در تغییر production مشخص باشد.

## Code organization and runtime configuration

- Keep small frontend features flat: a feature with one component keeps its TypeScript, template, styles and specs directly in its feature folder. Add `components/<name>/` and folders such as `services/`, `stores/`, `utils/` or `constants/` only when several units need grouping. Never create empty or redundant folders. Types still belong in `types/`. Keep `app.ts`, `app.config.ts`, `app.routes.ts` and `lib.routes.ts` at the root.
- Interfaces, type aliases and enums live in separate `types/<name>.types.ts` files. Specs may declare local types. Pure contract libraries keep declarations in `types/` and runtime constants separately.
- Bare `return;` statements are forbidden, including in tests. Use positive guards or explicit if/else; preserve loop exits, async cleanup and `finally` behavior. A function returning an optional value must explicitly return that value or `undefined` on every path.
- Generic validators, URL/CSRF/error helpers, factories and UI directives belong in the owning library, in their own feature folders. Apps contain application business logic. Remove unused files/functions and avoid pass-through wrappers.
- Browser applications are client-only. Do not add SSR entrypoints, hydration, `@angular/ssr`, `@angular/platform-server` or `PLATFORM_ID`/`isPlatformBrowser` guards. Retain real browser capability detection, native channel support and widget-kit compatibility.
- Deployment configuration has no built-in env/config defaults. Missing or malformed required configuration fails with a clear error. Hosts explicitly provide `CONTROL_CLIENT_RUNTIME`; runtime configuration must load before it is read. Optional user preferences are validated before overriding configured settings.
- Never edit `env/*.env` or `docs/operations/*.env.example` during agent work. Report required variables and obsolete variables to operations instead.
- Use the local commit workflow in the root `AGENTS.md` Git safety section. Push or merge only on explicit request. Merge into `dev` with `--no-ff`. Do not rebase or squash.
