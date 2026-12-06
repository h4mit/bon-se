import { HttpException, HttpStatus } from '@nestjs/common';
import { type Request } from 'express';
import {
   type ApiErrorResponse,
   type ApiResponseMeta,
   type ApiSuccessResponse
} from '@metabase-workspace/control/contracts';
import { ApplicationError } from '../../../shared/errors/application-error';
import type { ApplicationErrorCategory } from '../../../shared/errors/types/application-error.types';
import { ERROR_MESSAGES, SUCCESS_MESSAGE } from './api-messages';
import { UpstreamHttpException } from '../../../shared/errors/upstream-http.exception';
const STATUS_CODES: Record<number, string> = {
   [HttpStatus.BAD_REQUEST]: 'bad_request',
   [HttpStatus.UNAUTHORIZED]: 'unauthorized',
   [HttpStatus.FORBIDDEN]: 'forbidden',
   [HttpStatus.NOT_FOUND]: 'not_found',
   [HttpStatus.CONFLICT]: 'conflict',
   [HttpStatus.BAD_GATEWAY]: 'proxy_upstream_failed',
   [HttpStatus.SERVICE_UNAVAILABLE]: 'service_unavailable',
   [HttpStatus.GATEWAY_TIMEOUT]: 'gateway_timeout',
   [HttpStatus.INTERNAL_SERVER_ERROR]: 'internal_server_error'
};

const CATEGORY_STATUS: Record<ApplicationErrorCategory, HttpStatus> = {
   bad_request: HttpStatus.BAD_REQUEST,
   unauthorized: HttpStatus.UNAUTHORIZED,
   forbidden: HttpStatus.FORBIDDEN,
   not_found: HttpStatus.NOT_FOUND,
   conflict: HttpStatus.CONFLICT,
   too_large: HttpStatus.PAYLOAD_TOO_LARGE,
   bad_gateway: HttpStatus.BAD_GATEWAY,
   unavailable: HttpStatus.SERVICE_UNAVAILABLE,
   timeout: HttpStatus.GATEWAY_TIMEOUT,
   internal: HttpStatus.INTERNAL_SERVER_ERROR
};

export function buildSuccessResponse<T>(
   req: Request,
   statusCode: number,
   data: T
): ApiSuccessResponse<T> {
   return {
      success: true,
      statusCode,
      message: SUCCESS_MESSAGE,
      data,
      meta: buildMeta(req)
   };
}

export function buildErrorResponse(
   req: Request,
   exception: unknown
): ApiErrorResponse {
   const statusCode = statusCodeForException(exception);
   if (exception instanceof UpstreamHttpException) {
      const fallback =
         ERROR_MESSAGES[exception.fallbackCode] ??
         ERROR_MESSAGES.internal_server_error;
      return exception.toApiResponse(statusCode, buildMeta(req), fallback);
   }
   const { code, details } = parseException(exception, statusCode);

   return {
      success: false,
      statusCode,
      code,
      message:
         ERROR_MESSAGES[code] ??
         ERROR_MESSAGES[STATUS_CODES[statusCode] ?? 'internal_server_error'],
      ...(details === undefined ? {} : { details }),
      meta: buildMeta(req)
   };
}

export function statusCodeForException(exception: unknown): number {
   if (exception instanceof HttpException) return exception.getStatus();
   if (exception instanceof ApplicationError)
      return CATEGORY_STATUS[exception.category];
   return HttpStatus.INTERNAL_SERVER_ERROR;
}

export function buildManualErrorResponse(
   req: Request,
   statusCode: number,
   code = STATUS_CODES[statusCode] ?? 'internal_server_error'
): ApiErrorResponse {
   return {
      success: false,
      statusCode,
      code,
      message: ERROR_MESSAGES[code] ?? ERROR_MESSAGES.internal_server_error,
      meta: buildMeta(req)
   };
}

function buildMeta(req: Request): ApiResponseMeta {
   const requestId = req.headers['x-request-id'];
   return {
      timestamp: new Date().toISOString(),
      path: req.path,
      method: req.method,
      ...(typeof requestId === 'string' && requestId ? { requestId } : {})
   };
}

function parseException(
   exception: unknown,
   statusCode: number
): { code: string; details?: unknown } {
   if (exception instanceof ApplicationError) {
      return {
         code: normalizeCode(exception.code, statusCode),
         ...(exception.details === undefined
            ? {}
            : { details: exception.details })
      };
   }
   if (!(exception instanceof HttpException)) {
      return { code: 'internal_server_error' };
   }

   const response = exception.getResponse();
   if (typeof response === 'string') {
      return { code: normalizeCode(response, statusCode) };
   }

   if (!response || typeof response !== 'object') {
      return { code: STATUS_CODES[statusCode] ?? 'internal_server_error' };
   }

   const payload = response as Record<string, unknown>;
   const message = payload['message'];
   const rawCode =
      typeof payload['code'] === 'string'
         ? payload['code']
         : typeof message === 'string'
           ? message
           : typeof payload['error'] === 'string'
             ? payload['error']
             : undefined;

   return {
      code: normalizeCode(rawCode, statusCode, Array.isArray(message)),
      details: Array.isArray(message) ? message : payload['details']
   };
}

function normalizeCode(
   value: unknown,
   statusCode: number,
   validation = false
): string {
   if (validation) return 'validation_failed';
   if (typeof value !== 'string' || !value.trim()) {
      return STATUS_CODES[statusCode] ?? 'internal_server_error';
   }
   return (
      value
         .trim()
         .replace(/([a-z])([A-Z])/g, '$1_$2')
         .replace(/[^a-zA-Z0-9]+/g, '_')
         .replace(/^_+|_+$/g, '')
         .toLowerCase() ||
      (STATUS_CODES[statusCode] ?? 'internal_server_error')
   );
}
