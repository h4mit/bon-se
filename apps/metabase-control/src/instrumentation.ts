import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import type { ExpressLayerType } from '@opentelemetry/instrumentation-express';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-grpc';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { NodeSDK } from '@opentelemetry/sdk-node';
import {
   ATTR_SERVICE_NAME,
   ATTR_SERVICE_VERSION,
   ATTR_DEPLOYMENT_ENVIRONMENT_NAME
} from '@opentelemetry/semantic-conventions';
import { IncomingMessage } from 'node:http';
import { requiredEnvironmentVariable } from './config/environment-variable';
import {
   applyRequestName,
   rememberRequestSpan,
   upstreamSpanAttributes
} from './app/observability/tracing/helper/request-span';

const enabled =
   process.env.OTEL_SDK_DISABLED !== 'true' &&
   Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim());

if (enabled) {
   const sdk = new NodeSDK({
      resource: resourceFromAttributes({
         // Telemetry is identified by the deployment, never by a guess.
         [ATTR_SERVICE_NAME]: requiredEnvironmentVariable('OTEL_SERVICE_NAME'),
         [ATTR_SERVICE_VERSION]: requiredEnvironmentVariable(
            'OTEL_SERVICE_VERSION'
         ),
         [ATTR_DEPLOYMENT_ENVIRONMENT_NAME]: requiredEnvironmentVariable(
            'METABASE_ENVIRONMENT'
         )
      }),
      traceExporter: new OTLPTraceExporter(),
      metricReader: new PeriodicExportingMetricReader({
         exporter: new OTLPMetricExporter()
      }),
      instrumentations: [
         getNodeAutoInstrumentations({
            '@opentelemetry/instrumentation-fs': { enabled: false },
            // These repeat what the spans below already show.
            '@opentelemetry/instrumentation-router': { enabled: false },
            '@opentelemetry/instrumentation-mongoose': { enabled: false },
            '@opentelemetry/instrumentation-net': { enabled: false },
            '@opentelemetry/instrumentation-dns': { enabled: false },
            // Records every handled error a second time on its own spans;
            // ServiceErrorFilter records each one once on the transaction.
            '@opentelemetry/instrumentation-nestjs-core': { enabled: false },
            '@opentelemetry/instrumentation-express': {
               ignoreLayersType: ['middleware' as ExpressLayerType]
            },
            '@opentelemetry/instrumentation-http': {
               requestHook: (span, request) => {
                  if (request instanceof IncomingMessage)
                     rememberRequestSpan(request, span);
               },
               applyCustomAttributesOnSpan: (span, request) => {
                  applyRequestName(request, span);
               }
            },
            '@opentelemetry/instrumentation-undici': {
               startSpanHook: () => upstreamSpanAttributes()
            }
         })
      ]
   });

   sdk.start();

   const shutdown = (): void => {
      void sdk.shutdown().catch(error => {
         process.stderr.write(
            `${JSON.stringify({ '@timestamp': new Date().toISOString(), log: { level: 'error' }, message: 'otel_shutdown_failed', error: { type: error instanceof Error ? error.name : 'unknown' } })}\n`
         );
      });
   };
   process.once('SIGTERM', shutdown);
   process.once('SIGINT', shutdown);
}
