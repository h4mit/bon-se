#!/bin/sh
set -eu

template=/opt/metabase/observability.json.template
output=/tmp/metabase-observability.json
variables='${ELASTIC_RUM_ENABLED} ${ELASTIC_RUM_SERVICE_NAME} ${ELASTIC_RUM_SERVICE_VERSION} ${ELASTIC_RUM_ENVIRONMENT} ${ELASTIC_RUM_SERVER_URL} ${ELASTIC_RUM_TRANSACTION_SAMPLE_RATE} ${ELASTIC_RUM_DISTRIBUTED_TRACING_ORIGINS}'

envsubst "$variables" < "$template" > "$output"
