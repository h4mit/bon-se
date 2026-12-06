import { BadRequestException, HttpException } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import type { Request } from 'express';
import { ApplicationError } from '../../../shared/errors/application-error';
import { UpstreamHttpException } from '../../../shared/errors/upstream-http.exception';
import { buildErrorResponse } from './api-response';

/** Documents the global filter without claiming every route throws every status. */
export function documentApiErrors(document: OpenAPIObject): void {
   const components = (document.components ??= {});
   const schemas = (components.schemas ??= {});
   schemas['ApiErrorResponse'] = {
      type: 'object',
      required: ['success', 'statusCode', 'code', 'message', 'meta'],
      properties: {
         success: { type: 'boolean', enum: [false] },
         statusCode: { type: 'integer', minimum: 400, maximum: 599 },
         code: {
            oneOf: [{ type: 'string' }, { type: 'number' }],
            description:
               'Application code or a safe upstream code; use for programmatic handling.'
         },
         message: {
            type: 'object',
            required: ['fa', 'en'],
            properties: { fa: { type: 'string' }, en: { type: 'string' } }
         },
         details: {
            description:
               'Optional error-specific JSON. Validation errors contain an array of messages; upstream errors may contain safe diagnostic fields.'
         },
         meta: {
            type: 'object',
            required: ['timestamp', 'path', 'method'],
            properties: {
               timestamp: { type: 'string', format: 'date-time' },
               path: { type: 'string' },
               method: { type: 'string' },
               requestId: {
                  type: 'string',
                  description: 'Optional correlation identifier.'
               }
            }
         }
      }
   };
   const request = {
      path: '/api/example',
      method: 'POST',
      headers: { 'x-request-id': 'example-request-id' }
   } as unknown as Request;
   const errors: Record<string, unknown> = {
      validation: new BadRequestException({
         message: ['name must be a string']
      }),
      page_reference: new BadRequestException('page_used_in_action_bar'),
      widget_reference: new BadRequestException(
         'widget_used_for_authentication'
      ),
      deletion_conflict: new HttpException(
         'resource_deletion_in_progress',
         409
      ),
      unauthorized: new HttpException('unauthorized', 401),
      forbidden: new HttpException('forbidden', 403),
      not_found: new HttpException('not_found', 404),
      conflict: new HttpException('conflict', 409),
      unavailable: new ApplicationError('service_unavailable', 'unavailable'),
      timeout: new ApplicationError('gateway_timeout', 'timeout'),
      internal: new Error('Unexpected failure'),
      upstream: new UpstreamHttpException(
         422,
         'metapod_request_rejected',
         1042,
         { fa: 'اطلاعات کاربر معتبر نیست.', en: 'The user data is invalid.' },
         {
            source: 'metapod',
            statusCode: 422,
            requestId: 'upstream-request-id'
         }
      )
   };
   const examples = Object.fromEntries(
      Object.entries(errors).map(([name, error]) => {
         const value = buildErrorResponse(request, error);
         value.meta.timestamp = '2026-01-01T00:00:00.000Z';
         return [
            name,
            { summary: `${value.statusCode} — ${value.code}`, value }
         ];
      })
   );
   const responses = (components.responses ??= {});
   responses['ApiError'] = {
      description:
         'Standard Bon3 error for failures handled by the global filter. HTTP status matches statusCode. Examples are illustrative; applicable failures depend on the operation. Gateway-generated responses may differ.',
      content: {
         'application/json': {
            schema: { $ref: '#/components/schemas/ApiErrorResponse' },
            examples
         }
      }
   };
   for (const item of Object.values(document.paths)) {
      for (const method of [
         'get',
         'post',
         'put',
         'patch',
         'delete',
         'options',
         'head',
         'trace'
      ] as const) {
         const operation = item[method];
         if (!operation) continue;
         operation.responses ??= {};
         operation.responses['default'] ??= {
            $ref: '#/components/responses/ApiError'
         };
      }
   }
}
