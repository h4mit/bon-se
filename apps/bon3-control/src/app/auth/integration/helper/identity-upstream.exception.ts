import { HttpStatus } from '@nestjs/common';
import { UpstreamHttpException } from '../../../shared/errors/upstream-http.exception';

const publicStatus = new Set([400, 401, 403, 409, 422, 429]);

/** Raw provider bodies can contain credentials, OTPs, or identifying attributes. */
export function identityUpstreamException(
   source: 'keycloak' | 'metati',
   response: Response
): UpstreamHttpException {
   const status = response.status;
   const requestId = response.headers.get('x-request-id');
   const kind =
      status === 401 || status === 403
         ? 'auth_failed'
         : status === 409
           ? 'auth_conflict'
           : status === 400 || status === 422
             ? 'request_rejected'
             : status === 429
               ? 'rate_limited'
               : 'upstream_failed';
   return new UpstreamHttpException(
      publicStatus.has(status) ? status : HttpStatus.BAD_GATEWAY,
      `${source}_${kind}`,
      undefined,
      undefined,
      {
         source,
         statusCode: status,
         ...(requestId && /^[a-zA-Z0-9._:-]{1,128}$/.test(requestId)
            ? { requestId }
            : {})
      }
   );
}
