import { PayloadTooLargeException } from '@nestjs/common';
import type { Response } from 'express';
import { safeUpstreamError } from '../../../shared/errors/safe-upstream-error';
import type { UpstreamErrorCode } from '../../../shared/errors/types/safe-upstream-error.types';

/**
 * Upstream headers never passed to the browser: hop-by-hop and CORS headers,
 * redirects and cookies, and browser security policy, which belongs to the
 * BFF (an upstream value could re-enable framing or cross-origin embedding).
 */
const SKIP_RESPONSE_HEADERS = new Set([
   'content-encoding',
   'content-length',
   'transfer-encoding',
   'connection',
   'keep-alive',
   'access-control-allow-origin',
   'access-control-allow-credentials',
   'access-control-allow-methods',
   'access-control-allow-headers',
   'access-control-expose-headers',
   'access-control-max-age',
   'location',
   'server',
   'set-cookie',
   'www-authenticate',
   'content-security-policy',
   'content-security-policy-report-only',
   'cross-origin-embedder-policy',
   'cross-origin-opener-policy',
   'cross-origin-resource-policy',
   'origin-agent-cluster',
   'referrer-policy',
   'strict-transport-security',
   'x-content-type-options',
   'x-dns-prefetch-control',
   'x-download-options',
   'x-frame-options',
   'x-permitted-cross-domain-policies',
   'x-xss-protection'
]);
const SAFE_CORRELATION_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const W3C_TRACE_ID = /^[a-f0-9]{32}$/i;

export function copyResponseHeaders(
   upstream: globalThis.Response,
   res: Response
): void {
   upstream.headers.forEach((value, header) => {
      if (!SKIP_RESPONSE_HEADERS.has(header.toLowerCase())) {
         res.setHeader(header, value);
      }
   });
}

/** @throws PayloadTooLargeException once the body exceeds `maxBytes`. */
export async function readResponseBody(
   response: globalThis.Response,
   maxBytes: number
): Promise<Buffer> {
   const declaredLength = Number(response.headers.get('content-length'));
   if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw new PayloadTooLargeException('proxy_response_too_large');
   }
   if (!response.body) return Buffer.alloc(0);
   const reader = response.body.getReader();
   const chunks: Uint8Array[] = [];
   let total = 0;
   while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
         await reader.cancel('proxy_response_too_large');
         throw new PayloadTooLargeException('proxy_response_too_large');
      }
      chunks.push(value);
   }
   return Buffer.concat(
      chunks.map(chunk => Buffer.from(chunk)),
      total
   );
}

/** A well-formed upstream request id, from headers or the error body. */
export function upstreamRequestId(
   headers: Headers,
   fallback?: string
): string | undefined {
   const requestId =
      headers.get('x-request-id') ??
      headers.get('x-correlation-id') ??
      fallback;
   return requestId && SAFE_CORRELATION_ID.test(requestId)
      ? requestId
      : undefined;
}

export function upstreamTraceId(headers: Headers): string | undefined {
   const direct = headers.get('x-trace-id');
   if (direct && SAFE_CORRELATION_ID.test(direct)) return direct;
   const traceId = headers.get('traceparent')?.split('-')[1];
   return traceId && W3C_TRACE_ID.test(traceId) ? traceId : undefined;
}

/** The safe error code and request id of a JSON error body, if any. */
export function upstreamError(
   response: globalThis.Response,
   body: Buffer
): { code?: UpstreamErrorCode; requestId?: string } {
   const contentType = response.headers.get('content-type') ?? '';
   if (!contentType.toLowerCase().includes('application/json')) return {};
   try {
      return safeUpstreamError(JSON.parse(body.toString('utf8')) as unknown);
   } catch {
      return {};
   }
}
