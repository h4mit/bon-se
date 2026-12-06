# Keep in step with package.json#packageManager when pnpm is upgraded.
ARG PNPM_BOOTSTRAP_VERSION=12.9.1
ARG NODE_IMAGE=node:24-bookworm-slim

FROM ${NODE_IMAGE} AS build

WORKDIR /workspace

ENV HUSKY=0 \
    NX_DAEMON=false \
    NX_ISOLATE_PLUGINS=false \
    NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=10000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=120000 \
    NPM_CONFIG_FETCH_TIMEOUT=300000

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches/ patches/
COPY tools/workspace-tools/package.json tools/workspace-tools/package.json

# Bootstrap a fixed pnpm; it then switches itself to package.json#packageManager.
ARG PNPM_BOOTSTRAP_VERSION
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \
    --mount=type=secret,id=npm_ca,target=/run/secrets/npm_ca \
    if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    npm install --global --no-audit --no-fund "pnpm@${PNPM_BOOTSTRAP_VERSION}"

# Install scripts are skipped like the other images: the CI runner has no
# GitHub access (sharp from @capacitor/assets downloads libvips there) and
# the backend build needs no native postinstall step.
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \
    --mount=type=secret,id=npm_ca,target=/run/secrets/npm_ca \
    --mount=type=cache,id=bon3-pnpm-store,target=/pnpm/store,sharing=locked \
    if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    pnpm install --frozen-lockfile --ignore-scripts --store-dir /pnpm/store

COPY . .

ARG BUILD_CONFIGURATION=production

RUN bash tools/release/build-image-artifacts.sh \
    build bon3-control "${BUILD_CONFIGURATION}" /artifacts


FROM ${NODE_IMAGE} AS runtime-dependencies

WORKDIR /workspace

ENV HUSKY=0 \
    NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=10000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=120000 \
    NPM_CONFIG_FETCH_TIMEOUT=300000

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches/ patches/
COPY tools/workspace-tools/package.json tools/workspace-tools/package.json

# Bootstrap a fixed pnpm; it then switches itself to package.json#packageManager.
ARG PNPM_BOOTSTRAP_VERSION
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \
    --mount=type=secret,id=npm_ca,target=/run/secrets/npm_ca \
    if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    npm install --global --no-audit --no-fund "pnpm@${PNPM_BOOTSTRAP_VERSION}"

COPY tools/release/build-image-artifacts.sh tools/release/build-image-artifacts.sh

RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \
    --mount=type=secret,id=npm_ca,target=/run/secrets/npm_ca \
    --mount=type=cache,id=bon3-pnpm-store,target=/pnpm/store,sharing=locked \
    if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    PNPM_STORE_DIR=/pnpm/store \
    bash tools/release/build-image-artifacts.sh runtime-dependencies /artifacts


# Files the runtime image copies. CI builds them on the runner and replaces
# this stage with `--build-context artifacts=<dir>`, so the stages above are
# skipped there; see tools/release/build-image-artifacts.sh.
FROM scratch AS artifacts

COPY --from=runtime-dependencies /artifacts/ /
COPY --from=build /artifacts/ /


FROM ${NODE_IMAGE} AS runtime

ENV NODE_ENV=production \
    BON3_ADMIN_HOST=0.0.0.0 \
    BON3_ADMIN_PORT=4301 \
    OTEL_SERVICE_NAME=bon3-control \
    OTEL_EXPORTER_OTLP_PROTOCOL=grpc

WORKDIR /app

COPY --from=artifacts --chown=node:node /app/ ./

USER node

EXPOSE 4301

HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:4301/api/readyz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "src/main.js"]
