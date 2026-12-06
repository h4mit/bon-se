import type {
   UpstreamCall,
   UpstreamOutcome
} from '../types/proxy-upstream.telemetry.types';
import { Injectable, Logger } from '@nestjs/common';
import {
   currentRequestId,
   currentTraceId
} from '../../../observability/request-context/middleware/request-context.middleware';
import {
   safeRequestDiagnostics,
   safeResponseDiagnostics
} from '../../../observability/request-context/helper/safe-request-diagnostics';

import { labelRequest } from '../../../observability/tracing/helper/request-span';
import type { ProxyBusinessErrorResponse } from '../types/proxy-business-response.types';
import {
   upstreamError,
   upstreamRequestId,
   upstreamTraceId
} from '../helper/proxy-upstream.response';

/** Transaction labels and one structured log line per upstream call. */
@Injectable()
export class ProxyUpstreamTelemetry {
   constructor(private readonly logger: Logger) {}

   recordResponse(
      call: UpstreamCall,
      response: globalThis.Response,
      body: Buffer,
      businessError: ProxyBusinessErrorResponse | null
   ): void {
      const target = new URL(call.targetUrl);
      const status = response.status;
      const parsedError = upstreamError(response, body);
      const requestId = upstreamRequestId(
         response.headers,
         parsedError.requestId
      );
      const traceId = upstreamTraceId(response.headers);
      const code = businessError?.details.upstream.code ?? parsedError.code;
      const outcome = outcomeOf(status, businessError);

      labelRequest(call.req, {
         'bon3.upstream.service': call.microserviceKey,
         'bon3.upstream.host': target.hostname,
         'bon3.upstream.path': target.pathname,
         'bon3.upstream.status': status,
         'bon3.upstream.outcome': outcome,
         ...(requestId ? { 'bon3.upstream.request_id': requestId } : {}),
         ...(traceId ? { 'bon3.upstream.trace_id': traceId } : {}),
         ...(code ? { 'bon3.upstream.error_code': String(code) } : {})
      });

      const payload = {
         event: businessError
            ? 'proxy.upstream.business_error'
            : 'proxy.upstream.response',
         ...correlation(call.microserviceKey),
         microserviceKey: call.microserviceKey,
         request: {
            method: call.req.method,
            path: target.pathname,
            ...safeRequestDiagnostics(call.req, call.requestHeaders)
         },
         upstream: {
            host: target.host,
            status,
            outcome,
            ...(businessError ? businessError.details.upstream : {}),
            contentType: response.headers.get('content-type') ?? undefined,
            contentLength: response.headers.get('content-length') ?? undefined,
            ...(requestId ? { requestId } : {}),
            ...(traceId ? { traceId } : {}),
            ...(code ? { code } : {}),
            ...safeResponseDiagnostics(
               response.headers,
               body,
               outcome !== 'success'
            )
         },
         durationMs: call.durationMs
      };
      if (status >= 500) this.logger.error(payload);
      else if (status >= 400 || businessError) this.logger.warn(payload);
      else this.logger.log(payload);
   }

   recordFailure(call: UpstreamCall, failureKind: string): void {
      const target = new URL(call.targetUrl);
      labelRequest(call.req, {
         'bon3.upstream.service': call.microserviceKey,
         'bon3.upstream.host': target.hostname,
         'bon3.upstream.path': target.pathname,
         'bon3.upstream.outcome': 'transport_failure',
         'bon3.upstream.failure': failureKind
      });
      this.logger.error({
         event: 'proxy.upstream.failed',
         ...correlation(call.microserviceKey),
         microserviceKey: call.microserviceKey,
         method: call.req.method,
         targetHost: target.host,
         failureKind,
         request: safeRequestDiagnostics(call.req, call.requestHeaders),
         durationMs: call.durationMs
      });
   }
}

/** A coarse, log-safe classification of a network-level fetch failure. */
export function transportFailureKind(error: unknown): string {
   const code =
      error && typeof error === 'object' && 'cause' in error
         ? (error as { cause?: { code?: unknown } }).cause?.code
         : undefined;
   switch (code) {
      case 'ENOTFOUND':
         return 'dns';
      case 'ECONNREFUSED':
         return 'connection_refused';
      case 'ECONNRESET':
         return 'connection_reset';
      case 'ETIMEDOUT':
         return 'connection_timeout';
      case 'CERT_HAS_EXPIRED':
      case 'DEPTH_ZERO_SELF_SIGNED_CERT':
         return 'tls';
      default:
         return 'connection_failed';
   }
}

function outcomeOf(
   status: number,
   businessError: ProxyBusinessErrorResponse | null
): UpstreamOutcome {
   if (businessError) return 'business_error';
   if (status < 400) return 'success';
   return status < 500 ? 'client_error' : 'server_error';
}

function correlation(microserviceKey: string): Record<string, unknown> {
   return {
      tags: ['api_call', 'proxy', 'upstream', microserviceKey],
      ...(currentRequestId() ? { requestId: currentRequestId() } : {}),
      ...(currentTraceId() ? { traceId: currentTraceId() } : {})
   };
}
