# syntax=docker/dockerfile:1

ARG MONGO_VERSION=7.0
FROM mongo:${MONGO_VERSION}

HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=12 \
   CMD mongosh --quiet --eval "quit(db.hello().isWritablePrimary ? 0 : 1)"
