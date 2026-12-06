import {
   BadGatewayException,
   GatewayTimeoutException,
   Injectable
} from '@nestjs/common';
import type { Response } from 'express';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';
import { currentRequestId } from '../../../observability/request-context/middleware/request-context.middleware';
import type { ProxyRequest, ServiceProxyTarget } from '../../types/proxy.types';
import { normalizeProxyBusinessError } from '../helper/proxy-business-response';
import {
   upstreamBody,
   upstreamHeaders,
   upstreamUrl
} from '../helper/proxy-upstream.request';
import {
   copyResponseHeaders,
   readResponseBody,
   upstreamRequestId
} from '../helper/proxy-upstream.response';
import {
   ProxyUpstreamTelemetry,
   transportFailureKind
} from './proxy-upstream.telemetry';
import type { UpstreamCall } from '../types/proxy-upstream.telemetry.types';
import {
   labelRequest,
   nameRequest,
   withUpstreamService
} from '../../../observability/tracing/helper/request-span';
import { metapodUserLabels } from '../../../observability/tracing/helper/user-labels';

/**
 * Forwards an authorized proxy request to its microservice and relays the
 * response. Business errors hidden in a 2xx body are normalized to a 4xx;
 * timeouts and transport failures become gateway errors. `beforeSuccess`
 * runs before a successful response is sent, e.g. to set cookies on it.
 */
@Injectable()
export class ProxyUpstreamService {
   constructor(private readonly telemetry: ProxyUpstreamTelemetry) {}

   async forward(
      route: ServiceProxyTarget,
      req: ProxyRequest,
      res: Response,
      metapodToken?: string,
      beforeSuccess?: () => Promise<void>
   ): Promise<void> {
      const call: Omit<UpstreamCall, 'durationMs'> = {
         microserviceKey: route.microserviceKey,
         req,
         requestHeaders: upstreamHeaders(req, metapodToken),
         targetUrl: upstreamUrl(route, req)
      };
      nameRequest(req, `${req.method} /api/${route.microserviceKey}/*path`);
      if (metapodToken) labelRequest(req, metapodUserLabels(metapodToken));
      const startedAt = Date.now();
      const response = await this.fetchUpstream(call);

      copyResponseHeaders(response, res);
      const body = await readResponseBody(
         response,
         positiveInteger('METABASE_PROXY_MAX_RESPONSE_BYTES')
      );
      const businessError = normalizeProxyBusinessError({
         body,
         contentType: response.headers.get('content-type'),
         upstreamStatus: response.status,
         wwwAuthenticate: response.headers.get('www-authenticate'),
         path: req.path,
         method: req.method,
         requestId: currentRequestId(),
         upstreamRequestId: upstreamRequestId(response.headers)
      });
      this.telemetry.recordResponse(
         { ...call, durationMs: Date.now() - startedAt },
         response,
         body,
         businessError
      );
      if (businessError) {
         res.status(response.status >= 400 ? response.status : 422);
         res.setHeader('content-type', 'application/json; charset=utf-8');
         res.send(businessError);
      } else {
         if (response.ok) await beforeSuccess?.();
         res.status(response.status);
         res.send(body);
      }
   }

   private async fetchUpstream(
      call: Omit<UpstreamCall, 'durationMs'>
   ): Promise<globalThis.Response> {
      const controller = new AbortController();
      const timer = setTimeout(
         () => controller.abort(),
         positiveInteger('METABASE_PROXY_TIMEOUT_MS')
      );
      const startedAt = Date.now();
      try {
         const body = upstreamBody(call.req);
         const init: RequestInit & { duplex?: 'half' } = {
            method: call.req.method,
            headers: call.requestHeaders,
            body,
            redirect: 'manual',
            signal: controller.signal
         };
         // A streamed (multipart) body requires half-duplex fetch.
         if (body === (call.req as unknown as BodyInit)) init.duplex = 'half';
         return await withUpstreamService(call.microserviceKey, () =>
            fetch(call.targetUrl, init)
         );
      } catch (error) {
         const timedOut = error instanceof Error && error.name === 'AbortError';
         this.telemetry.recordFailure(
            { ...call, durationMs: Date.now() - startedAt },
            timedOut ? 'timeout' : transportFailureKind(error)
         );
         if (timedOut)
            throw new GatewayTimeoutException('proxy_upstream_timeout');
         throw new BadGatewayException({
            code: 'proxy_upstream_failed',
            details: { source: 'proxy' }
         });
      } finally {
         clearTimeout(timer);
      }
   }
}

function positiveInteger(variable: string): number {
   const parsed = Number(requiredEnvironmentVariable(variable));
   if (Number.isInteger(parsed) && parsed > 0) return parsed;
   throw new Error('invalid_proxy_numeric_environment_variable');
}
