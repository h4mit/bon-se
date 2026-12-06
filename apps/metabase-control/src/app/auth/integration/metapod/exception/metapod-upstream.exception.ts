import { HttpStatus, type HttpException } from '@nestjs/common';
import { safeUpstreamError } from '../../../../shared/errors/safe-upstream-error';
import { UpstreamHttpException } from '../../../../shared/errors/upstream-http.exception';

export async function metapodUpstreamException(
   response: Response
): Promise<HttpException> {
   const payload = (await response.json().catch(() => null)) as Record<
      string,
      unknown
   > | null;
   const upstream = safeUpstreamError(payload);
   const headerRequestId = response.headers.get('x-request-id');
   const requestId = headerRequestId ?? upstream.requestId;
   const details = {
      source: 'metapod',
      statusCode: response.status,
      ...(typeof requestId === 'string' && requestId.length <= 128
         ? { requestId }
         : {}),
      ...(upstream.code === undefined ? {} : { upstreamCode: upstream.code })
   };
   const status =
      response.status === 400 ||
      response.status === 401 ||
      response.status === 403 ||
      response.status === 409 ||
      response.status === 422 ||
      response.status === 429
         ? response.status
         : HttpStatus.BAD_GATEWAY;
   const fallbackCode =
      response.status === 401 || response.status === 403
         ? 'metapod_auth_failed'
         : response.status === 409
           ? 'metapod_auth_conflict'
           : response.status === 400 || response.status === 422
             ? 'metapod_request_rejected'
             : response.status === 429
               ? 'metapod_rate_limited'
               : 'metapod_upstream_failed';
   return new UpstreamHttpException(
      status,
      fallbackCode,
      upstream.code,
      upstream.message,
      details
   );
}
