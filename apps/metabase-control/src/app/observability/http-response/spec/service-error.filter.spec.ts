import type { ArgumentsHost } from '@nestjs/common';
import { BadGatewayException } from '@nestjs/common';
import type { Request } from 'express';
import { ApplicationError } from '../../../shared/errors/application-error';
import type { AsyncLogService } from '../../logging/service/async-log.service';
import { ServiceErrorFilter } from '../filter/service-error.filter';

describe('ServiceErrorFilter', () => {
   it('logs a dependency failure with an actionable boundary and no cause message', () => {
      const enqueue = jest.fn();
      const json = jest.fn();
      const status = jest.fn(() => ({ json }));
      const request = {
         headers: { 'x-request-id': 'control-request-id' },
         params: {},
         path: '/api/admin/widget-release/upload',
         method: 'POST',
         query: {},
         body: {
            kind: 'image',
            password: 'request-secret',
            file: 'private-file-content'
         }
      } as unknown as Request;
      const host = {
         switchToHttp: () => ({
            getRequest: () => request,
            getResponse: () => ({ status })
         })
      } as unknown as ArgumentsHost;
      const error = new ApplicationError(
         'metadoc_connection_failed',
         'unavailable',
         {
            cause: new Error('Bearer secret-token at http://metadoc.internal'),
            details: {
               boundary: 'dependency',
               dependency: 'metadoc',
               operation: 'upload',
               reason: 'network',
               retryable: true
            },
            diagnostics: {
               boundary: 'dependency',
               component: 'object-storage',
               dependency: 'metadoc',
               operation: 'upload',
               failureKind: 'network',
               causeCode: 'ECONNREFUSED',
               retryable: true
            }
         }
      );

      new ServiceErrorFilter({ enqueue } as unknown as AsyncLogService).catch(
         error,
         host
      );

      expect(status).toHaveBeenCalledWith(503);
      expect(enqueue).toHaveBeenCalledWith(
         expect.objectContaining({
            type: 'service_error',
            message: 'metadoc_connection_failed',
            status: 503,
            payload: expect.objectContaining({
               requestId: 'control-request-id',
               request: expect.objectContaining({
                  body: {
                     kind: 'image',
                     password: '[REDACTED]',
                     file: '[REDACTED]'
                  }
               }),
               error: {
                  code: 'metadoc_connection_failed',
                  boundary: 'dependency',
                  component: 'object-storage',
                  dependency: 'metadoc',
                  operation: 'upload',
                  failureKind: 'network',
                  causeCode: 'ECONNREFUSED',
                  retryable: true
               }
            })
         })
      );
      expect(JSON.stringify(enqueue.mock.calls)).not.toContain('secret-token');
      expect(JSON.stringify(enqueue.mock.calls)).not.toContain(
         'request-secret'
      );
      expect(JSON.stringify(enqueue.mock.calls)).not.toContain(
         'private-file-content'
      );
      expect(JSON.stringify(enqueue.mock.calls)).not.toContain(
         'metadoc.internal'
      );
   });

   it('keeps the boundary visible for existing Metapod HTTP exceptions', () => {
      const enqueue = jest.fn();
      const json = jest.fn();
      const request = {
         headers: { 'x-request-id': 'control-request-id' },
         params: {},
         path: '/api/auth/portal/start',
         method: 'POST',
         query: {}
      } as unknown as Request;
      const host = {
         switchToHttp: () => ({
            getRequest: () => request,
            getResponse: () => ({ status: () => ({ json }) })
         })
      } as unknown as ArgumentsHost;

      new ServiceErrorFilter({ enqueue } as unknown as AsyncLogService).catch(
         new BadGatewayException({
            code: 'metapod_upstream_failed',
            details: {
               source: 'metapod',
               statusCode: 503,
               requestId: 'metapod-request-id'
            }
         }),
         host
      );

      expect(enqueue).toHaveBeenCalledWith(
         expect.objectContaining({
            payload: expect.objectContaining({
               requestId: 'control-request-id',
               error: expect.objectContaining({
                  boundary: 'dependency',
                  component: 'authentication',
                  dependency: 'metapod',
                  operation: '/api/auth/portal/start',
                  failureKind: 'upstream_error',
                  upstreamStatus: 503,
                  upstreamRequestId: 'metapod-request-id'
               })
            })
         })
      );
   });
});
