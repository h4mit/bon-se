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
            microserviceKey: 'metafin',
            req,
            requestHeaders: new Headers(),
            targetUrl: 'https://metafin.fam724.ir/api/metafin/v1/cards',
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
            'metabase.upstream.service': 'metafin',
            'metabase.upstream.host': 'metafin.fam724.ir',
            'metabase.upstream.status': 500,
            'metabase.upstream.outcome': 'server_error'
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
            'metabase.upstream.outcome': 'transport_failure',
            'metabase.upstream.failure': 'timeout'
         })
      );
   });
});
