import type { Span } from '@opentelemetry/api';
import { context, ROOT_CONTEXT } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import type { Request } from 'express';
import {
   applyRequestName,
   labelRequest,
   nameRequest,
   recordRequestError,
   rememberRequestSpan,
   upstreamSpanAttributes,
   withUpstreamService
} from '../helper/request-span';

function fakeSpan(): Span & jest.Mocked<Span> {
   return {
      addEvent: jest.fn(),
      setAttributes: jest.fn(),
      updateName: jest.fn()
   } as unknown as Span & jest.Mocked<Span>;
}

describe('request span', () => {
   it('labels the transaction and the error recorded for the request', () => {
      const req = {} as Request;
      const span = fakeSpan();
      rememberRequestSpan(req, span);

      labelRequest(req, { 'metabase.portal': 'metabank' });
      recordRequestError(req, new TypeError('secret detail'), 'csrf_invalid');

      expect(span.setAttributes).toHaveBeenCalledWith({
         'metabase.portal': 'metabank'
      });
      expect(span.addEvent).toHaveBeenCalledTimes(1);
      expect(span.addEvent).toHaveBeenCalledWith(
         'exception',
         expect.objectContaining({
            'metabase.portal': 'metabank',
            'exception.type': 'TypeError',
            'exception.message': 'csrf_invalid'
         })
      );
   });

   it('does nothing when telemetry is off', () => {
      const req = {} as Request;

      expect(() => {
         labelRequest(req, { 'metabase.portal': 'metabank' });
         recordRequestError(req, 'not an error', 'unknown');
      }).not.toThrow();
   });

   it('applies a name only to a request that set one', () => {
      const named = {} as Request;
      const unnamed = {} as Request;
      const span = fakeSpan();
      nameRequest(named, 'GET /api/metafin/*path');

      applyRequestName(unnamed, span);
      expect(span.updateName).not.toHaveBeenCalled();

      applyRequestName(named, span);
      expect(span.updateName).toHaveBeenCalledWith('GET /api/metafin/*path');
   });

   describe('upstream service', () => {
      const manager = new AsyncLocalStorageContextManager();

      beforeAll(() => {
         context.setGlobalContextManager(manager.enable());
      });

      afterAll(() => {
         context.disable();
      });

      it('names the service only for calls made inside it', () => {
         expect(context.active()).toBe(ROOT_CONTEXT);
         expect(upstreamSpanAttributes()).toEqual({});

         const inside = withUpstreamService('metafin', upstreamSpanAttributes);

         expect(inside).toEqual({ 'peer.service': 'metafin' });
         expect(upstreamSpanAttributes()).toEqual({});
      });
   });
});
