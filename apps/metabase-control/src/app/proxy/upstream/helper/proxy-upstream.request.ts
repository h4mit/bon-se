import { BadRequestException } from '@nestjs/common';
import { context, propagation } from '@opentelemetry/api';
import {
   clientContextFromRequest,
   clientForwardingHeaders
} from '../../../observability/request-context/helper/client-forwarding';
import type { ProxyRequest, ServiceProxyTarget } from '../../types/proxy.types';

/** Client headers an upstream may see; everything else is dropped. */
const FORWARDED_REQUEST_HEADERS = new Set([
   'accept',
   'accept-language',
   'content-type',
   'idempotency-key',
   'if-match',
   'if-none-match',
   'x-accept-language',
   'x-api-key',
   'x-metabase-client',
   'x-metabase-channel',
   'x-request-id'
]);

/**
 * `<route url>/api/<microservice>/<path>` with the request's query string.
 * @throws BadRequestException for a non-HTTP(S) or malformed target.
 */
export function upstreamUrl(
   route: ServiceProxyTarget,
   req: ProxyRequest
): string {
   const base = route.url.replace(/\/+$/, '');
   const path = `/${[
      'api',
      route.microserviceKey,
      route.path.replace(/^\/+/, '')
   ]
      .filter(Boolean)
      .join('/')}`;
   let url: URL;
   try {
      url = new URL(`${base}${path}`);
      if (route.port !== undefined) url.port = String(route.port);
   } catch {
      throw new BadRequestException({ code: 'proxy_target_invalid' });
   }
   if (!['http:', 'https:'].includes(url.protocol)) {
      throw new BadRequestException({ code: 'proxy_target_invalid' });
   }
   for (const [key, value] of Object.entries(req.query)) {
      if (Array.isArray(value)) {
         value.forEach(item => url.searchParams.append(key, String(item)));
      } else if (value !== undefined) {
         url.searchParams.set(key, String(value));
      }
   }
   return url.toString();
}

/**
 * Allow-listed client headers, the resolved end-user identity (IP, proto,
 * host, user agent) for per-client rate limiting and auditing, the user's
 * Metapod token, and the active trace context.
 */
export function upstreamHeaders(
   req: ProxyRequest,
   metapodToken?: string
): Headers {
   const headers = new Headers(
      clientForwardingHeaders(clientContextFromRequest(req))
   );
   for (const [name, value] of Object.entries(req.headers)) {
      if (
         !FORWARDED_REQUEST_HEADERS.has(name.toLowerCase()) ||
         value === undefined
      ) {
         continue;
      }
      headers.set(name, Array.isArray(value) ? value.join(',') : value);
   }
   if (metapodToken) headers.set('authorization', `Bearer ${metapodToken}`);
   propagation.inject(context.active(), headers, {
      set(carrier, key, value) {
         carrier.set(key, value);
      }
   });
   return headers;
}

/** Multipart bodies are streamed as-is; parsed bodies are re-serialized. */
export function upstreamBody(req: ProxyRequest): BodyInit | undefined {
   if (['GET', 'HEAD'].includes(req.method.toUpperCase())) return undefined;
   if (isMultipart(req)) return req as unknown as BodyInit;
   if (Buffer.isBuffer(req.body) || typeof req.body === 'string') {
      return req.body as BodyInit;
   }
   if (req.body === undefined || req.body === null) return undefined;
   return JSON.stringify(req.body);
}

function isMultipart(req: ProxyRequest): boolean {
   return (
      req
         .get('content-type')
         ?.toLowerCase()
         .startsWith('multipart/form-data;') ?? false
   );
}
