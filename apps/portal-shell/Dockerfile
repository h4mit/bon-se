# Keep in step with package.json#packageManager when pnpm is upgraded.
ARG PNPM_BOOTSTRAP_VERSION=12.9.1

FROM repo.fam724.ir/container-group/node:24-bookworm-slim AS build

WORKDIR /workspace

ENV HUSKY=0 \
    NX_DAEMON=false \
    NX_ISOLATE_PLUGINS=false \
    NPM_CONFIG_REGISTRY=https://repo.fam724.ir/repository/npm-group/ \
    NPM_CONFIG_FETCH_RETRIES=5 \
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

RUN --mount=type=cache,id=metabase-pnpm-store,target=/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile --ignore-scripts --store-dir /pnpm/store

COPY . .

ARG BUILD_CONFIGURATION=production

RUN bash tools/release/build-image-artifacts.sh \
    build portal-shell "${BUILD_CONFIGURATION}" /artifacts


# Files the runtime image copies. CI builds them on the runner and replaces
# this stage with `--build-context artifacts=<dir>`, so the build stage above
# is skipped there; see tools/release/build-image-artifacts.sh.
FROM scratch AS artifacts

COPY --from=build /artifacts/ /


FROM repo.fam724.ir/container-group/nginxinc/nginx-unprivileged:1.28-alpine AS runtime

ENV API_BASE_URL=http://metabase-control:4301 \
    ELASTIC_RUM_ENABLED=false \
    ELASTIC_RUM_SERVICE_NAME=portal-shell \
    ELASTIC_RUM_SERVICE_VERSION=unknown \
    ELASTIC_RUM_ENVIRONMENT=production \
    ELASTIC_RUM_SERVER_URL= \
    ELASTIC_RUM_TRANSACTION_SAMPLE_RATE=0.1 \
    ELASTIC_RUM_DISTRIBUTED_TRACING_ORIGINS=[]

COPY nginx.conf \
    /etc/nginx/templates/default.conf.template

# Extra CSP sources are comma-separated scheme://host[:port] origins; see
# docs/operations/README.md. Empty means same-origin only.
ENV METABASE_CSP_PROFILE=portal \
    METABASE_CSP_WIDGET_ORIGINS= \
    METABASE_CSP_CONNECT_ORIGINS= \
    METABASE_CSP_FRAME_ORIGINS= \
    METABASE_CSP_FRAME_ANCESTORS=

COPY --chmod=755 tools/nginx/render-security-headers.sh \
    /docker-entrypoint.d/25-render-security-headers.sh

COPY apps/portal-shell/observability.json.template \
    /opt/metabase/observability.json.template

COPY --chmod=755 apps/portal-shell/render-observability-config.sh \
    /docker-entrypoint.d/20-render-observability-config.sh

COPY --from=artifacts --chown=101:101 \
    /browser/ \
    /usr/share/nginx/html/

USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
