# Image and infrastructure handoff

این سند فرمان اجرایی تحویل سه image پروژه و الزام‌های MongoDB/Redis را برای تیم
عملیات مشخص می‌کند. هیچ secretای هنگام build وارد image نمی‌شود؛ secretها فقط
هنگام runtime از secret manager تزریق می‌شوند.

## Imageها

| Image                 | Dockerfile                            |   Port | Health check                  |
| --------------------- | ------------------------------------- | -----: | ----------------------------- |
| `bon3-control`        | `apps/bon3-control/Dockerfile`        | `4301` | `/api/healthz`, `/api/readyz` |
| `bon3-portal`         | `apps/portal-shell/Dockerfile`        | `8080` | `/healthz`                    |
| `bon3-control-portal` | `apps/bon3-control-portal/Dockerfile` | `8080` | `/healthz`                    |

هر سه image با user غیر root اجرا می‌شوند. filesystem در deployment باید
read-only، capabilityها حذف‌شده و `no-new-privileges` فعال باشد. frontendها
فایل static ارائه می‌کنند و عمداً `/api/*` را proxy نمی‌کنند؛ APISIX/Ingress
باید API را پیش از fallback رابط کاربری route کند.

## Build و push

مقادیر نمونه زیر باید در runner سازمان با مقادیر واقعی جایگزین شوند:

```bash
export IMAGE_REGISTRY_PREFIX=registry.example.org/team/bon3
export RELEASE_TAG="1.0.7"

docker buildx build --platform linux/amd64 \
  --build-arg BUILD_CONFIGURATION=production \
  -f apps/bon3-control/Dockerfile \
  -t "$IMAGE_REGISTRY_PREFIX/bon3-control:$RELEASE_TAG" --push .

docker buildx build --platform linux/amd64 \
  --build-arg BUILD_CONFIGURATION=production \
  -f apps/portal-shell/Dockerfile \
  -t "$IMAGE_REGISTRY_PREFIX/bon3-portal:$RELEASE_TAG" --push .

docker buildx build --platform linux/amd64 \
  --build-arg BUILD_CONFIGURATION=production \
  -f apps/bon3-control-portal/Dockerfile \
  -t "$IMAGE_REGISTRY_PREFIX/bon3-control-portal:$RELEASE_TAG" --push .
```

ایمیج‌های پایه از Docker Hub و بسته‌ها از npm عمومی دریافت می‌شوند. برای mirror، مقادیر `NODE_IMAGE` و `NGINX_IMAGE` را با `--build-arg` بدهید. تنظیم اختیاری npm با `--secret id=npmrc,src=/secure/build.npmrc` و CA خصوصی با `--secret id=npm_ca,src=/secure/ca.pem` فقط هنگام نصب mount می‌شوند. فایل secret باید بیرون build context باشد. گواهی رجیستری ایمیج را در trust store خود Docker daemon تنظیم کنید.

در GitLab، runner شِل با Docker از `CI_REGISTRY_IMAGE` برای انتشار استفاده می‌کند. برای رجیستری دیگر `IMAGE_REGISTRY_PREFIX`، `IMAGE_REGISTRY_HOST`، `IMAGE_REGISTRY_USER` و `IMAGE_REGISTRY_PASSWORD` را تنظیم کنید. `NPM_CONFIG_FILE` و `NPM_CA_FILE` متغیرهای اختیاری نوع File در CI هستند. runner باید اجازهٔ خواندن این فایل‌ها را داشته باشد.

در وضعیت فعلی فقط image production ساخته می‌شود. هنگام اضافه‌شدن محیط stage،
`BUILD_CONFIGURATION=stage` و tag مستقل stage استفاده شود. image production باید
با digest deploy شود، نه `latest`:

```bash
docker buildx imagetools inspect \
  "$IMAGE_REGISTRY_PREFIX/bon3-control:$RELEASE_TAG"
```

## Compose smoke test

Compose صرفاً نمونه deployment و smoke داخلی است. فایل env واقعی بیرون Git و
با permission محدود نگهداری شود:

```bash
export PORTAL_SHELL_IMAGE_TAG="$RELEASE_TAG"
export BON3_CONTROL_PORTAL_IMAGE_TAG="$RELEASE_TAG"
export BON3_CONTROL_IMAGE_TAG="$RELEASE_TAG"

docker compose \
  --env-file /secure/path/bon3-control.production.env \
  -f docker-compose.production.yml \
  pull

docker compose \
  --env-file /secure/path/bon3-control.production.env \
  -f docker-compose.production.yml \
  up -d --no-build

docker compose -f docker-compose.production.yml ps
curl --fail http://127.0.0.1:4200/healthz
curl --fail http://127.0.0.1:4303/healthz
curl --fail http://127.0.0.1:4301/api/healthz
curl --fail http://127.0.0.1:4301/api/readyz
```

در production واقعی بهتر است Compose image را build نکند؛ pipeline imageها را
push و orchestrator همان digest تأییدشده را pull کند.

## Routing الزامی APISIX/Ingress

دامنه public پورتال:

1. `/api/*` به `bon3-control:4301`؛
2. سایر مسیرها به service `portal-shell:8080`.

دامنه داخلی Control Portal:

1. `/api/*` به `bon3-control:4301`؛
2. سایر مسیرها به `bon3-control-portal:8080`؛
3. دسترسی فقط از شبکه/VPN مدیریتی و allowlist backend.

این ترتیب لازم است چون frontendها API را با URL نسبی `/api` صدا می‌زنند. TLS
در gateway terminate می‌شود و headerهای trusted باید ابتدا از ورودی client حذف
و سپس توسط gateway inject شوند.

## MongoDB موردنیاز

- MongoDB `7.x` یا نسخه سازمانی سازگار، با authentication و TLS؛
- database اختصاصی `bon3_control` و user اختصاصی با دسترسی read/write و
  امکان ساخت index فقط برای migration job؛
- replica set/managed HA برای production، backup زمان‌بندی‌شده و restore drill؛
- اتصال فقط از workload backend/migration، بدون publish عمومی؛
- `MONGODB_HOSTS`، `MONGODB_DB` و credentialهای MongoDB از secret manager؛
- `autoIndex=false` در production؛ indexها را تیم دیتابیس پیش از rollout هر
  release که index را تغییر می‌دهد، طبق [ایندکس‌های MongoDB](mongodb-indexes.md)
  می‌سازد. حذف/خالی‌کردن MongoDB بخشی از deploy نیست.

## Redis موردنیاز

- Redis `7.x` با TLS و ACL؛ مقدار اتصال در `REDIS_URL` و ترجیحاً `rediss://`؛
- Redis منبع حقیقت نیست، اما برای cache توزیع‌شده، route cache و rate limit بین
  replicaها الزامی است؛ نبود آن `/api/readyz` را fail می‌کند؛
- commandهای لازم: `PING`, `GET`, `SET`, `DEL`, `SCAN`, `EVAL`, `INCR`,
  `EXPIRE`, `TTL`, `HGET`, `HSET`, `HDEL`, `AUTH`, `SELECT`, `QUIT`؛
- دسترسی شبکه فقط از backend، سقف memory و alert reconnect/error؛
- policy حافظه production ترجیحاً `noeviction` با ظرفیت کافی است تا rate-limit
  تحت فشار حافظه دور زده نشود؛ cache را می‌توان بعد از incident خالی کرد؛
- persistence برای correctness اجباری نیست، ولی در صورت فعال‌سازی باید TLS،
  ACL و backup policy سازمان رعایت شود.

MongoDB و Redis داخل imageهای application قرار نمی‌گیرند. imageهای موجود در
`compose/mongo` و `compose/redis` فقط برای development/smoke هستند و جایگزین
سرویس managed یا HA production نیستند.

## قبل از تحویل ترافیک

1. migration MongoDB پاس شده باشد.
2. `/api/healthz` و `/api/readyz` سبز باشند.
3. ورود Keycloak و خواندن/نوشتن bucket خصوصی S3 از شبکهٔ workload بررسی شود.
4. upload/read لوگو از مسیر `bon3-control -> S3` تست شود.
5. Control Portal از اینترنت عمومی قابل دسترس نباشد.
6. frontendها روی دامنه خودشان `/api` را به backend همان محیط برسانند.
7. Swagger در production خاموش و log/secret redaction تأیید شود.
