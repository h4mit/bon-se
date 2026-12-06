import type {
   ProxyBusinessResponseInput,
   ProxyBusinessErrorResponse
} from '../types/proxy-business-response.types';
import { ERROR_MESSAGES } from '../../../observability/http-response/helper/api-messages';
import { safeUpstreamError } from '../../../shared/errors/safe-upstream-error';
import { apisixOidcErrorCode } from './apisix-oidc-error';

export function normalizeProxyBusinessError(
   input: ProxyBusinessResponseInput
): ProxyBusinessErrorResponse | null {
   const payload = jsonResponseBody(input.contentType, input.body);
   const responseCode =
      typeof payload?.['responseCode'] === 'number'
         ? payload['responseCode']
         : undefined;
   const failed =
      payload?.['success'] === false ||
      (responseCode !== undefined && responseCode !== 0);
   if (!failed) {
      const gatewayCode = apisixOidcErrorCode(
         input.upstreamStatus,
         input.wwwAuthenticate ?? null,
         payload
      );
      return gatewayCode ? gatewayError(input, gatewayCode) : null;
   }

   const upstream = safeUpstreamError(payload);
   const code = upstream.code ?? responseCode ?? 'proxy_business_error';
   const upstreamRequestId = input.upstreamRequestId ?? upstream.requestId;

   return {
      success: false,
      statusCode: input.upstreamStatus >= 400 ? input.upstreamStatus : 422,
      code,
      message: upstream.message ?? {
         fa: 'سرویس مقصد پیام خطای معتبری ارسال نکرد.',
         en: 'The upstream service did not return a valid error message.'
      },
      details: {
         source: 'proxy',
         upstream: {
            statusCode: input.upstreamStatus,
            ...(upstreamRequestId ? { requestId: upstreamRequestId } : {}),
            ...(upstream.code === undefined ? {} : { code: upstream.code }),
            ...(responseCode === undefined ? {} : { responseCode }),
            ...(upstream.validation ? { validation: upstream.validation } : {})
         }
      },
      meta: {
         timestamp: new Date().toISOString(),
         path: input.path,
         method: input.method,
         ...(input.requestId ? { requestId: input.requestId } : {})
      }
   };
}

function gatewayError(
   input: ProxyBusinessResponseInput,
   code: string
): ProxyBusinessErrorResponse {
   return {
      success: false,
      statusCode: input.upstreamStatus,
      code,
      message: ERROR_MESSAGES[code],
      details: {
         source: 'proxy',
         upstream: {
            statusCode: input.upstreamStatus,
            ...(input.upstreamRequestId
               ? { requestId: input.upstreamRequestId }
               : {}),
            code
         }
      },
      meta: {
         timestamp: new Date().toISOString(),
         path: input.path,
         method: input.method,
         ...(input.requestId ? { requestId: input.requestId } : {})
      }
   };
}

function jsonResponseBody(
   contentType: string | null,
   body: Buffer
): Record<string, unknown> | null {
   if (
      body.length === 0 ||
      !contentType?.toLowerCase().includes('application/json')
   ) {
      return null;
   }
   try {
      const parsed: unknown = JSON.parse(body.toString('utf8'));
      return record(parsed);
   } catch {
      return null;
   }
}

function record(value: unknown): Record<string, unknown> | null {
   return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
}
