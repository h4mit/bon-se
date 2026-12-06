import {
   BadRequestException,
   ConflictException,
   HttpStatus,
   NotFoundException
} from '@nestjs/common';
import type { Request } from 'express';
import { ApplicationError } from '../../../shared/errors/application-error';
import { UpstreamHttpException } from '../../../shared/errors/upstream-http.exception';
import {
   buildErrorResponse,
   statusCodeForException
} from '../helper/api-response';

function request(): Request {
   return {
      headers: { 'x-request-id': 'request-123' },
      path: '/api/widgets/example',
      method: 'GET'
   } as unknown as Request;
}

describe('API error response', () => {
   it('maps a typed application error without exposing its cause', () => {
      const error = new ApplicationError(
         'storage_object_not_found',
         'not_found',
         { cause: new Error('rustfs_get_404 secret/object/key') }
      );

      const response = buildErrorResponse(request(), error);

      expect(response).toEqual({
         success: false,
         statusCode: HttpStatus.NOT_FOUND,
         code: 'storage_object_not_found',
         message: {
            fa: 'این فایل پیدا نشد.',
            en: 'This file was not found.'
         },
         meta: {
            timestamp: expect.any(String),
            path: '/api/widgets/example',
            method: 'GET',
            requestId: 'request-123'
         }
      });
      expect(JSON.stringify(response)).not.toContain('secret/object/key');
   });

   it('preserves known HTTP exception codes and localized messages', () => {
      const response = buildErrorResponse(
         request(),
         new NotFoundException('portal_not_found')
      );

      expect(response.statusCode).toBe(HttpStatus.NOT_FOUND);
      expect(response.code).toBe('portal_not_found');
      expect(response.message.en).toBe('This portal was not found.');
   });

   it.each([
      [
         'widget_used_in_pages',
         'این ویجت در یک صفحه استفاده شده است. اول آن را از صفحه بردارید.',
         'This widget is used on a page. Remove it from the page first.'
      ],
      [
         'widget_used_in_services',
         'این ویجت به یک سرویس وصل است. اول آن را از سرویس جدا کنید، بعد تغییرش دهید یا حذفش کنید.',
         'This widget is connected to a service. Disconnect it first, then change or delete it.'
      ]
   ])('localizes the %s deletion error', (code, fa, en) => {
      const response = buildErrorResponse(
         request(),
         new BadRequestException(code)
      );

      expect(response).toMatchObject({
         statusCode: HttpStatus.BAD_REQUEST,
         code,
         message: { fa, en }
      });
   });

   it('localizes a stale deletion conflict', () => {
      const response = buildErrorResponse(
         request(),
         new ConflictException('resource_deletion_changed')
      );

      expect(response).toMatchObject({
         statusCode: HttpStatus.CONFLICT,
         code: 'resource_deletion_changed',
         message: {
            fa: 'وضعیت این مورد تغییر کرده است. صفحه را تازه کنید و دوباره امتحان کنید.',
            en: 'This item has changed. Refresh the page and try again.'
         }
      });
   });

   it('preserves a safe upstream code and message for the client', () => {
      const response = buildErrorResponse(
         request(),
         new UpstreamHttpException(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'metapod_request_rejected',
            1042,
            {
               fa: 'اطلاعات کاربر معتبر نیست.',
               en: 'The user data is invalid.'
            },
            {
               source: 'metapod',
               statusCode: 422,
               requestId: 'metapod-request-1'
            }
         )
      );

      expect(response).toMatchObject({
         statusCode: 422,
         code: 1042,
         message: {
            fa: 'اطلاعات کاربر معتبر نیست.',
            en: 'The user data is invalid.'
         },
         details: {
            source: 'metapod',
            statusCode: 422,
            requestId: 'metapod-request-1'
         }
      });
   });

   it('reports the Metadoc boundary while keeping its internal cause private', () => {
      const response = buildErrorResponse(
         request(),
         new ApplicationError('metadoc_connection_failed', 'unavailable', {
            cause: new Error('connect ECONNREFUSED 10.0.0.5:4400'),
            details: {
               boundary: 'dependency',
               dependency: 'metadoc',
               operation: 'upload',
               reason: 'network',
               retryable: true
            }
         })
      );

      expect(response).toMatchObject({
         statusCode: HttpStatus.SERVICE_UNAVAILABLE,
         code: 'metadoc_connection_failed',
         message: {
            fa: 'فعلاً نمی‌توانیم فایل را ذخیره یا باز کنیم. چند لحظه بعد دوباره امتحان کنید.',
            en: 'We cannot save or open files right now. Try again in a moment.'
         },
         details: {
            boundary: 'dependency',
            dependency: 'metadoc',
            operation: 'upload',
            reason: 'network',
            retryable: true
         }
      });
      expect(JSON.stringify(response)).not.toContain('10.0.0.5');
   });

   it('normalizes class-validator failures without leaking an unstable code', () => {
      const response = buildErrorResponse(
         request(),
         new BadRequestException({
            message: ['name must be a string'],
            error: 'Bad Request',
            statusCode: 400
         })
      );

      expect(response.code).toBe('validation_failed');
      expect(response.details).toEqual(['name must be a string']);
   });

   it('maps unexpected failures to a safe internal error', () => {
      const error = new Error('mongodb credentials leaked');

      expect(statusCodeForException(error)).toBe(
         HttpStatus.INTERNAL_SERVER_ERROR
      );
      expect(buildErrorResponse(request(), error).code).toBe(
         'internal_server_error'
      );
      expect(
         JSON.stringify(buildErrorResponse(request(), error))
      ).not.toContain('credentials');
   });
});
