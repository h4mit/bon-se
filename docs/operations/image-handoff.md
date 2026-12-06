# Image and infrastructure handoff

این سند فرمان اجرایی تحویل سه image پروژه و الزام‌های MongoDB/Redis را برای تیم
عملیات مشخص می‌کند. هیچ secretای هنگام build وارد image نمی‌شود؛ secretها فقط
هنگام runtime از secret manager تزریق می‌شوند.

## Imageها

| Image                     | Dockerfile                                |   Port | Health check                  |
| ------------------------- | ----------------------------------------- | -----: | ----------------------------- |
| `metabase-control`        | `apps/metabase-control/Dockerfile`        | `4301` | `/api/healthz`, `/api/readyz` |
| `metabase-portal`         | `apps/portal-shell/Dockerfile`            | `8080` | `/healthz`                    |
| `metabase-control-portal` | `apps/metabase-control-portal/Dockerfile` | `8080` | `/healthz`                    |

هر سه image با user غیر root اجرا می‌شوند. filesystem در deployment باید
read-only، capabilityها حذف‌شده و `no-new-privileges` فعال باشد. frontendها
فایل static ارائه می‌کنند و عمداً `/api/*` را proxy نمی‌کنند؛ APISIX/Ingress
باید API را پیش از fallback رابط کاربری route کند.

## Build و push

مقادیر نمونه زیر باید در runner سازمان با مقادیر واقعی جایگزین شوند:

```bash
export IMAGE_REGISTRY=repo.fam724.ir/container-registry/meta
export RELEASE_TAG="1.0.7"

docker buildx build --platform linux/amd64 \
  --build-arg BUILD_CONFIGURATION=production \
  -f apps/metabase-control/Dockerfile \
  -t "$IMAGE_REGISTRY/metabase-control:$RELEASE_TAG" --push .

docker buildx build --platform linux/amd64 \
  --build-arg BUILD_CONFIGURATION=production \
  -f apps/portal-shell/Dockerfile \
  -t "$IMAGE_REGISTRY/metabase-portal:$RELEASE_TAG" --push .

docker buildx build --platform linux/amd64 \
  --build-arg BUILD_CONFIGURATION=production \
  -f apps/metabase-control-portal/Dockerfile \
  -t "$IMAGE_REGISTRY/metabase-control-portal:$RELEASE_TAG" --push .
```

Dockerfileها trust anchor عمومی `certificates/fam-root-ca.crt` را برای registry
داخلی نصب می‌کنند؛ فایل credential نیست. fingerprint آن باید در فرآیند
تغییرات امنیتی توسط DevOps تأیید شود. خاموش‌کردن TLS verification مجاز نیست.

در وضعیت فعلی فقط image production ساخته می‌شود. هنگام اضافه‌شدن محیط stage،
`BUILD_CONFIGURATION=stage` و tag مستقل stage استفاده شود. image production باید
با digest deploy شود، نه `latest`:

```bash
docker buildx imagetools inspect \
  "$IMAGE_REGISTRY/metabase-control:$RELEASE_TAG"
```

## Compose smoke test

Compose صرفاً نمونه deployment و smoke داخلی است. فایل env واقعی بیرون Git و
با permission محدود نگهداری شود:

```bash
export NEXUS_IMAGE_PREFIX="$IMAGE_REGISTRY"
export PORTAL_SHELL_IMAGE_TAG="$RELEASE_TAG"
export METABASE_CONTROL_PORTAL_IMAGE_TAG="$RELEASE_TAG"
export METABASE_CONTROL_IMAGE_TAG="$RELEASE_TAG"

docker compose \
  --env-file /secure/path/metabase-control.production.env \
  -f docker-compose.production.yml \
  pull

docker compose \
  --env-file /secure/path/metabase-control.production.env \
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

1. `/api/*` به `metabase-control:4301`؛
2. سایر مسیرها به service `portal-shell:8080`.

دامنه داخلی Control Portal:

1. `/api/*` به `metabase-control:4301`؛
2. سایر مسیرها به `metabase-control-portal:8080`؛
3. دسترسی فقط از شبکه/VPN مدیریتی و allowlist backend.

این ترتیب لازم است چون frontendها API را با URL نسبی `/api` صدا می‌زنند. TLS
در gateway terminate می‌شود و headerهای trusted باید ابتدا از ورودی client حذف
و سپس توسط gateway inject شوند.

## MongoDB موردنیاز

- MongoDB `7.x` یا نسخه سازمانی سازگار، با authentication و TLS؛
- database اختصاصی `metabase_control` و user اختصاصی با دسترسی read/write و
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
3. قرارداد Metapod و Metadoc از شبکه workload پاس شود.
4. upload/read لوگو از مسیر `metabase-control -> Metadoc` تست شود.
5. Control Portal از اینترنت عمومی قابل دسترس نباشد.
6. frontendها روی دامنه خودشان `/api` را به backend همان محیط برسانند.
7. Swagger در production خاموش و log/secret redaction تأیید شود.
