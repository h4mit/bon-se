# Keep in step with package.json#packageManager when pnpm is upgraded.
ARG PNPM_BOOTSTRAP_VERSION=12.9.1
ARG NODE_IMAGE=node:24-bookworm-slim
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.28-alpine

FROM ${NODE_IMAGE} AS build

WORKDIR /workspace

ENV HUSKY=0 \
    NX_DAEMON=false \
    NX_ISOLATE_PLUGINS=false \
    NPM_CONFIG_FETCH_RETRIES=5 \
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

RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \
    --mount=type=secret,id=npm_ca,target=/run/secrets/npm_ca \
    --mount=type=cache,id=bon3-pnpm-store,target=/pnpm/store,sharing=locked \
    if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    pnpm install --frozen-lockfile --ignore-scripts --store-dir /pnpm/store

COPY . .

ARG BUILD_CONFIGURATION=production

RUN bash tools/release/build-image-artifacts.sh \
    build bon3-control-portal "${BUILD_CONFIGURATION}" /artifacts


# Files the runtime image copies. CI builds them on the runner and replaces
# this stage with `--build-context artifacts=<dir>`, so the build stage above
# is skipped there; see tools/release/build-image-artifacts.sh.
FROM scratch AS artifacts

COPY --from=build /artifacts/ /


FROM ${NGINX_IMAGE} AS runtime

ENV API_BASE_URL=http://bon3-control:4301

COPY nginx.conf \
    /etc/nginx/templates/default.conf.template

# Extra CSP sources are comma-separated scheme://host[:port] origins; see
# docs/operations/README.md. Empty means same-origin only.
ENV BON3_CSP_PROFILE=control \
    BON3_CSP_WIDGET_ORIGINS= \
    BON3_CSP_CONNECT_ORIGINS= \
    BON3_CSP_FRAME_ORIGINS= \
    BON3_CSP_FRAME_ANCESTORS=

COPY --chmod=755 tools/nginx/render-security-headers.sh \
    /docker-entrypoint.d/25-render-security-headers.sh

COPY --from=artifacts --chown=101:101 \
    /browser/ \
    /usr/share/nginx/html/

USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
