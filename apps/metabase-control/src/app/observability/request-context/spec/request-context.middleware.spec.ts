import type { Span } from '@opentelemetry/api';
import { rememberRequestSpan } from '../../tracing/helper/request-span';
import type { NextFunction, Request, Response } from 'express';
import { trace } from '@opentelemetry/api';
import {
   currentRequestLanguage,
   currentTraceId,
   requestContextMiddleware
} from '../middleware/request-context.middleware';

describe('requestContextMiddleware', () => {
   afterEach(() => jest.restoreAllMocks());

   it('preserves a safe caller request ID and exposes it in the response', () => {
      const req = {
         headers: { 'x-request-id': 'client-request-42' }
      } as unknown as Request;
      const setHeader = jest.fn();
      const next = jest.fn();

      requestContextMiddleware(
         req,
         { setHeader } as unknown as Response,
         next as NextFunction
      );

      expect(req.headers['x-request-id']).toBe('client-request-42');
      expect(setHeader).toHaveBeenCalledWith(
         'X-Request-Id',
         'client-request-42'
      );
      expect(next).toHaveBeenCalledTimes(1);
   });

   it('replaces an unsafe request ID with a generated UUID', () => {
      const req = {
         headers: { 'x-request-id': 'invalid request id with spaces' }
      } as unknown as Request;
      const setHeader = jest.fn();

      requestContextMiddleware(
         req,
         { setHeader } as unknown as Response,
         jest.fn() as NextFunction
      );

      expect(req.headers['x-request-id']).toMatch(
         /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      );
      expect(setHeader).toHaveBeenCalledWith(
         'X-Request-Id',
         req.headers['x-request-id']
      );
   });

   it('normalizes x-accept-language and exposes it to dependency clients', () => {
      const req = {
         headers: {
            'x-request-id': 'localized-request',
            'x-accept-language': 'EN'
         }
      } as unknown as Request;
      let language = 'unset';

      requestContextMiddleware(
         req,
         { setHeader: jest.fn() } as unknown as Response,
         (() => {
            language = currentRequestLanguage();
         }) as NextFunction
      );

      expect(req.headers['x-accept-language']).toBe('en');
      expect(language).toBe('en');
   });

   it('uses fa when x-accept-language is absent or unsupported', () => {
      const req = {
         headers: { 'x-accept-language': 'de' }
      } as unknown as Request;
      let language = 'unset';

      requestContextMiddleware(
         req,
         { setHeader: jest.fn() } as unknown as Response,
         (() => {
            language = currentRequestLanguage();
         }) as NextFunction
      );

      expect(req.headers['x-accept-language']).toBe('fa');
      expect(language).toBe('fa');
   });

   it('labels the transaction with the ID backends receive', () => {
      const setAttributes = jest.fn();
      const req = {
         headers: { 'x-request-id': 'request-1' }
      } as unknown as Request;
      rememberRequestSpan(req, { setAttributes } as unknown as Span);

      requestContextMiddleware(
         req,
         { setHeader: jest.fn() } as unknown as Response,
         jest.fn() as NextFunction
      );

      expect(setAttributes).toHaveBeenCalledWith(
         expect.objectContaining({ 'metabase.request_id': 'request-1' })
      );
   });

   it('exposes the active W3C trace ID in response and request context', () => {
      const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
      jest.spyOn(trace, 'getActiveSpan').mockReturnValue({
         spanContext: () => ({
            traceId,
            spanId: '00f067aa0ba902b7',
            traceFlags: 1
         })
      } as ReturnType<typeof trace.getActiveSpan>);
      const setHeader = jest.fn();
      let contextTraceId: string | undefined;

      requestContextMiddleware(
         { headers: {} } as Request,
         { setHeader } as unknown as Response,
         (() => {
            contextTraceId = currentTraceId();
         }) as NextFunction
      );

      expect(setHeader).toHaveBeenCalledWith('X-Trace-Id', traceId);
      expect(contextTraceId).toBe(traceId);
   });
});
