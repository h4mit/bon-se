# Keep in step with package.json#packageManager when pnpm is upgraded.
ARG PNPM_BOOTSTRAP_VERSION=12.9.1

FROM repo.fam724.ir/container-group/node:24-bookworm-slim AS build

WORKDIR /workspace

ENV HUSKY=0 \
    NX_DAEMON=false \
    NX_ISOLATE_PLUGINS=false \
    NPM_CONFIG_REGISTRY=https://repo.fam724.ir/repository/npm-group/ \
    NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=10000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=120000 \
    NPM_CONFIG_FETCH_TIMEOUT=300000

COPY certificates/fam-root-ca.crt \
    /usr/local/share/ca-certificates/fam-root-ca.crt

ENV NODE_EXTRA_CA_CERTS=/usr/local/share/ca-certificates/fam-root-ca.crt \
    NPM_CONFIG_CAFILE=/usr/local/share/ca-certificates/fam-root-ca.crt

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY certificates/fam-root-ca.crt certificates/fam-root-ca.crt
COPY tools/workspace-tools/package.json tools/workspace-tools/package.json

# Bootstrap a fixed pnpm; it then switches itself to package.json#packageManager.
# Never install "latest": Nexus can list a version before it serves the tarball.
ARG PNPM_BOOTSTRAP_VERSION
RUN npm install --global --no-audit --no-fund "pnpm@${PNPM_BOOTSTRAP_VERSION}"

# Install scripts are skipped like the other images: the CI runner has no
# GitHub access (sharp from @capacitor/assets downloads libvips there) and
# the backend build needs no native postinstall step.
RUN --mount=type=cache,id=metabase-pnpm-store,target=/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile --ignore-scripts --store-dir /pnpm/store

COPY . .

ARG BUILD_CONFIGURATION=production

RUN bash tools/release/build-image-artifacts.sh \
    build metabase-control "${BUILD_CONFIGURATION}" /artifacts


FROM repo.fam724.ir/container-group/node:24-bookworm-slim AS runtime-dependencies

WORKDIR /workspace

ENV HUSKY=0 \
    NPM_CONFIG_REGISTRY=https://repo.fam724.ir/repository/npm-group/ \
    NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=10000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=120000 \
    NPM_CONFIG_FETCH_TIMEOUT=300000

COPY certificates/fam-root-ca.crt \
    /usr/local/share/ca-certificates/fam-root-ca.crt

ENV NODE_EXTRA_CA_CERTS=/usr/local/share/ca-certificates/fam-root-ca.crt \
    NPM_CONFIG_CAFILE=/usr/local/share/ca-certificates/fam-root-ca.crt

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY certificates/fam-root-ca.crt certificates/fam-root-ca.crt
COPY tools/workspace-tools/package.json tools/workspace-tools/package.json

# Bootstrap a fixed pnpm; it then switches itself to package.json#packageManager.
# Never install "latest": Nexus can list a version before it serves the tarball.
ARG PNPM_BOOTSTRAP_VERSION
RUN npm install --global --no-audit --no-fund "pnpm@${PNPM_BOOTSTRAP_VERSION}"

COPY tools/release/build-image-artifacts.sh tools/release/build-image-artifacts.sh

RUN --mount=type=cache,id=metabase-pnpm-store,target=/pnpm/store,sharing=locked \
    PNPM_STORE_DIR=/pnpm/store \
    bash tools/release/build-image-artifacts.sh runtime-dependencies /artifacts


# Files the runtime image copies. CI builds them on the runner and replaces
# this stage with `--build-context artifacts=<dir>`, so the stages above are
# skipped there; see tools/release/build-image-artifacts.sh.
FROM scratch AS artifacts

COPY --from=runtime-dependencies /artifacts/ /
COPY --from=build /artifacts/ /


FROM repo.fam724.ir/container-group/node:24-bookworm-slim AS runtime

ENV NODE_ENV=production \
    METABASE_ADMIN_HOST=0.0.0.0 \
    METABASE_ADMIN_PORT=4301 \
    OTEL_SERVICE_NAME=metabase-control \
    OTEL_EXPORTER_OTLP_PROTOCOL=grpc

WORKDIR /app

COPY --from=artifacts --chown=node:node /app/ ./

USER node

EXPOSE 4301

HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:4301/api/readyz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "src/main.js"]
