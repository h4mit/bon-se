import type { Logger } from '@nestjs/common';
import type { Span } from '@opentelemetry/api';
import { rememberRequestSpan } from '../../observability/tracing/helper/request-span';
import { ProxyUpstreamTelemetry } from '../upstream/service/proxy-upstream.telemetry';
import type { UpstreamCall } from '../upstream/types/proxy-upstream.telemetry.types';
import type { ProxyRequest } from '../types/proxy.types';

describe('ProxyUpstreamTelemetry', () => {
   function setup(): {
      telemetry: ProxyUpstreamTelemetry;
      setAttributes: jest.Mock;
      call: UpstreamCall;
   } {
      const setAttributes = jest.fn();
      const req = {
         method: 'POST',
         headers: {},
         query: {}
      } as unknown as ProxyRequest;
      rememberRequestSpan(req, { setAttributes } as unknown as Span);
      return {
         telemetry: new ProxyUpstreamTelemetry({
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn()
         } as unknown as Logger),
         setAttributes,
         call: {
            microserviceKey: 'accounts',
            req,
            requestHeaders: new Headers(),
            targetUrl: 'https://accounts.example.test/api/accounts/v1/cards',
            durationMs: 12
         }
      };
   }

   it('labels the transaction with the upstream result', () => {
      const { telemetry, setAttributes, call } = setup();

      telemetry.recordResponse(
         call,
         new Response('{}', { status: 500 }),
         Buffer.from('{}'),
         null
      );

      expect(setAttributes).toHaveBeenCalledWith(
         expect.objectContaining({
            'bon3.upstream.service': 'accounts',
            'bon3.upstream.host': 'accounts.example.test',
            'bon3.upstream.status': 500,
            'bon3.upstream.outcome': 'server_error'
         })
      );
   });

   it('never sets client span attributes that fake a dependency', () => {
      const { telemetry, setAttributes, call } = setup();

      telemetry.recordResponse(
         call,
         new Response('{}'),
         Buffer.from('{}'),
         null
      );

      const labels = setAttributes.mock.calls[0]?.[0] as Record<
         string,
         unknown
      >;
      expect(labels).not.toHaveProperty('server.address');
      expect(labels).not.toHaveProperty('http.request.method');
   });

   it('labels a transport failure with its kind', () => {
      const { telemetry, setAttributes, call } = setup();

      telemetry.recordFailure(call, 'timeout');

      expect(setAttributes).toHaveBeenCalledWith(
         expect.objectContaining({
            'bon3.upstream.outcome': 'transport_failure',
            'bon3.upstream.failure': 'timeout'
         })
      );
   });
});
