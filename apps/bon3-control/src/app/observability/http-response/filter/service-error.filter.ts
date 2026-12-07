import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import type { RequestWithPortalContext } from '../../../portal/common/types/portal-context.types';
import {
   buildErrorResponse,
   statusCodeForException
} from '../helper/api-response';
import { AsyncLogService } from '../../logging/service/async-log.service';
import { ApplicationError } from '../../../shared/errors/application-error';
import { isRecord } from '@bon3/control-validators';
import { currentTraceId } from '../../request-context/middleware/request-context.middleware';
import { safeRequestDiagnostics } from '../../request-context/helper/safe-request-diagnostics';
import {
   labelRequest,
   recordRequestError
} from '../../tracing/helper/request-span';

@Catch()
export class ServiceErrorFilter implements ExceptionFilter {
   constructor(private readonly logs: AsyncLogService) {}

   catch(exception: unknown, host: ArgumentsHost): void {
      const ctx = host.switchToHttp();
      const req = ctx.getRequest<
         RequestWithPortalContext & { user?: { username?: string } }
      >();
      const res = ctx.getResponse<{
         status: (c: number) => { json: (b: unknown) => void };
      }>();
      const status = statusCodeForException(exception);
      const body = buildErrorResponse(req, exception);
      const diagnostics =
         exception instanceof ApplicationError
            ? exception.diagnostics
            : dependencyDiagnostics(
                 String(body.code),
                 body.details,
                 req.path,
                 status
              );
      labelRequest(req, { 'bon3.error.code': String(body.code) });
      recordRequestError(req, exception, String(body.code));
      this.logs.enqueue({
         type: 'service_error',
         level: status >= 500 ? 'error' : 'warn',
         at: new Date().toISOString(),
         message: String(body.code),
         portal: req.portalContext?.portalName ?? '',
         lang: String(req.params.lang ?? ''),
         path: req.path,
         method: req.method,
         status,
         user: req.user?.username,
         payload: {
            requestId: body.meta.requestId,
            traceId: currentTraceId(),
            request: safeRequestDiagnostics(req),
            error: {
               code: body.code,
               ...(diagnostics ?? {
                  boundary: 'application',
                  component: 'http',
                  operation: `${req.method} ${req.path}`,
                  failureKind:
                     status >= 500 ? 'unexpected_error' : 'request_rejected',
                  retryable: status >= 500,
                  ...(exception instanceof Error
                     ? { exceptionType: exception.name }
                     : {})
               })
            }
         }
      });
      res.status(status).json(body);
   }
}

function dependencyDiagnostics(
   code: string,
   details: unknown,
   operation: string,
   status: number
): Record<string, unknown> | undefined {
   const value = isRecord(details) ? details : {};
   const detailSource =
      typeof value['source'] === 'string' ? value['source'] : undefined;
   const dependency = knownDependency(detailSource) ?? dependencyFromCode(code);
   if (!dependency) return undefined;

   const upstreamStatus =
      typeof value['statusCode'] === 'number'
         ? value['statusCode']
         : typeof value['upstreamStatus'] === 'number'
           ? value['upstreamStatus']
           : undefined;
   const upstreamRequestId =
      typeof value['requestId'] === 'string'
         ? value['requestId']
         : typeof value['upstreamRequestId'] === 'string'
           ? value['upstreamRequestId']
           : undefined;
   return {
      boundary: 'dependency',
      component:
         dependency === 'keycloak' || dependency === 'metati'
            ? 'authentication'
            : dependency === 's3'
              ? 'object-storage'
              : 'proxy',
      dependency,
      operation,
      failureKind: failureKind(code, status),
      retryable: status >= 500 || status === 429,
      ...(upstreamStatus === undefined ? {} : { upstreamStatus }),
      ...(upstreamRequestId ? { upstreamRequestId } : {})
   };
}

function knownDependency(value: string | undefined): string | undefined {
   return value === 'keycloak' ||
      value === 'metati' ||
      value === 's3' ||
      value === 'proxy'
      ? value
      : undefined;
}

function dependencyFromCode(code: string): string | undefined {
   if (code.startsWith('metati_')) return 'metati';
   if (code.startsWith('keycloak_')) return 'keycloak';
   if (code.startsWith('s3_') || code.startsWith('object_storage_'))
      return 's3';
   if (code.startsWith('proxy_')) return 'proxy';
   return undefined;
}

function failureKind(code: string, status: number): string {
   if (code.includes('timeout')) return 'timeout';
   if (code.includes('rate_limit')) return 'rate_limited';
   if (code.includes('invalid') || code.includes('missing'))
      return 'invalid_response';
   if (code.includes('unavailable')) return 'connection';
   if (code.includes('upstream')) return 'upstream_error';
   return status >= 500 ? 'dependency_error' : 'request_rejected';
}
