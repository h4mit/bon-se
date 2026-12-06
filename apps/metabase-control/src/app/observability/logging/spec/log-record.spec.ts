import { logRecord, writeLogRecord } from '../helper/log-record';

const timestamp = '2026-11-04T00:00:00.000Z';

function record(message: unknown, stack?: string) {
   return logRecord({ timestamp, level: 'log', message, stack });
}

describe('logRecord', () => {
   const environment = { ...process.env };

   beforeEach(() => {
      process.env.OTEL_SERVICE_NAME = 'metabase-control';
      process.env.METABASE_ENVIRONMENT = 'stage';
      delete process.env.OTEL_SERVICE_VERSION;
   });

   afterAll(() => {
      process.env = environment;
   });

   it('writes a plain message with the service identity', () => {
      expect(record('Service created')).toEqual({
         '@timestamp': timestamp,
         log: { level: 'info' },
         message: 'Service created',
         ecs: { version: '8.11.0' },
         service: { name: 'metabase-control', environment: 'stage' }
      });
   });

   it('maps known fields to ECS and keeps the rest under metabase', () => {
      expect(
         record({
            event: 'proxy.upstream.response',
            tags: ['api_call', 'proxy'],
            requestId: 'request-1',
            traceId: 'trace-1',
            durationMs: 1.5,
            path: '/api/metafin/v1/accounts',
            method: 'GET',
            status: 200,
            portal: 'internetbank',
            lang: '',
            microserviceKey: 'metafin'
         })
      ).toMatchObject({
         message: 'proxy.upstream.response',
         event: { action: 'proxy.upstream.response', duration: 1_500_000 },
         tags: ['api_call', 'proxy'],
         trace: { id: 'trace-1' },
         http: {
            request: { id: 'request-1', method: 'GET' },
            response: { status_code: 200 }
         },
         url: { path: '/api/metafin/v1/accounts' },
         labels: { portal: 'internetbank' },
         metabase: { microserviceKey: 'metafin' }
      });
   });

   it('stores upstream-defined values as text so types cannot conflict', () => {
      const result = record({
         event: 'proxy.upstream.response',
         request: { query: { page: '2' } },
         upstream: {
            code: 1001,
            responseCode: 7,
            body: { data: { nested: true } }
         }
      });

      expect(result['metabase']).toEqual({
         request: { query: '{"page":"2"}' },
         upstream: {
            code: '1001',
            responseCode: '7',
            body: '{"data":{"nested":true}}'
         }
      });
   });

   it('bounds a large upstream value', () => {
      const result = record({ upstream: { body: 'x'.repeat(5000) } });
      const metabase = result['metabase'] as { upstream: { body: string } };

      expect(metabase.upstream.body).toHaveLength(4096 + '[TRUNCATED]'.length);
      expect(metabase.upstream.body.endsWith('[TRUNCATED]')).toBe(true);
   });

   it('reports an Error in the ECS error fields', () => {
      const error = new TypeError('broken');

      expect(record(error)).toMatchObject({
         message: 'broken',
         error: {
            type: 'TypeError',
            message: 'broken',
            stack_trace: error.stack
         }
      });
   });

   it('separates error details from the ECS error fields', () => {
      expect(
         record({
            event: 'metapod_unavailable',
            error: {
               code: 503,
               exceptionType: 'HttpException',
               boundary: 'dependency'
            }
         })
      ).toMatchObject({
         error: { code: '503', type: 'HttpException' },
         metabase: { failure: { boundary: 'dependency' } }
      });
   });

   it('keeps a logged stack with a plain message', () => {
      expect(record('failed', 'Error: failed\n    at x')).toMatchObject({
         message: 'failed',
         error: { stack_trace: 'Error: failed\n    at x' }
      });
   });
});

describe('writeLogRecord', () => {
   it('never loses a line to a value JSON cannot encode', () => {
      const output = { write: jest.fn() };

      writeLogRecord(output as unknown as NodeJS.WritableStream, {
         value: BigInt(1)
      });

      expect(JSON.parse(String(output.write.mock.calls[0]?.[0]))).toMatchObject(
         {
            log: { level: 'error' },
            message: 'log.serialization_failed'
         }
      );
   });
});
