# syntax=docker/dockerfile:1

ARG REDIS_VERSION=7.4-alpine
FROM redis:${REDIS_VERSION}

HEALTHCHECK --interval=5s --timeout=3s --start-period=5s --retries=12 \
   CMD redis-cli --raw ping | grep -q '^PONG$'
