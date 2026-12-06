import type { Response } from 'express';
import { Readable } from 'node:stream';
import { controller, request } from './proxy.test-helpers';
import type { RequestWithUser } from './proxy.test-helpers';

describe('ProxyController upstream forwarding', () => {
   afterEach(() => jest.restoreAllMocks());

   it('accepts a relative HttpClient request without widget-specific headers', async () => {
      const previous = {
         timeoutMs: process.env.METABASE_PROXY_TIMEOUT_MS,
         maxResponseBytes: process.env.METABASE_PROXY_MAX_RESPONSE_BYTES
      };
      process.env.METABASE_PROXY_TIMEOUT_MS = '1000';
      process.env.METABASE_PROXY_MAX_RESPONSE_BYTES = '1024';
      const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
         new Response('{"ok":true}', {
            status: 200,
            headers: {
               'content-type': 'application/json',
               'x-request-id': 'upstream-request-1',
               'x-trace-id': 'upstream-trace-1'
            }
         })
      );
      const responseMock = {
         setHeader: jest.fn(),
         status: jest.fn(),
         send: jest.fn()
      };
      const response = responseMock as unknown as Response;
      const serviceRequest = request();
      serviceRequest.query = { page: '2' };
      serviceRequest.headers.authorization = 'Bearer browser-token';
      const tokenLookup = jest.fn().mockResolvedValue('upstream-token');
      const debug = jest.fn();
      const log = jest.fn();

      try {
         await controller({
            auth: {
               metapodAccessToken: tokenLookup
            },
            logger: { debug, log }
         }).forward(
            { microserviceKey: 'metapay', version: 'v1', path: 'transfers' },
            serviceRequest,
            response
         );

         expect(fetchMock.mock.calls[0]?.[0]).toBe(
            'https://metapay.internal/api/metapay/v1/transfers?page=2'
         );
         const headers = fetchMock.mock.calls[0]?.[1]?.headers as Headers;
         expect(headers.get('authorization')).toBe('Bearer upstream-token');
         expect(headers.has('cookie')).toBe(false);
         expect(headers.has('x-metabase-widget')).toBe(false);
         expect(headers.has('x-metabase-service')).toBe(false);
         expect(tokenLookup).toHaveBeenCalledWith('session-1');
         expect(debug).toHaveBeenCalledWith({
            event: 'proxy.authorization.attached',
            microserviceKey: 'metapay',
            scheme: 'Bearer',
            source: 'session-vault'
         });
         expect(JSON.stringify(debug.mock.calls)).not.toContain(
            'upstream-token'
         );
         expect(log).toHaveBeenCalledWith(
            expect.objectContaining({
               event: 'proxy.upstream.response',
               tags: ['api_call', 'proxy', 'upstream', 'metapay'],
               microserviceKey: 'metapay',
               request: expect.objectContaining({
                  method: 'GET',
                  path: '/api/metapay/v1/transfers',
                  headers: { authorization: '[REDACTED]' }
               }),
               upstream: expect.objectContaining({
                  host: 'metapay.internal',
                  status: 200,
                  outcome: 'success',
                  requestId: 'upstream-request-1',
                  traceId: 'upstream-trace-1',
                  body: { kind: 'omitted', bytes: 11 }
               })
            })
         );
      } finally {
         if (previous.timeoutMs === undefined)
            delete process.env.METABASE_PROXY_TIMEOUT_MS;
         else process.env.METABASE_PROXY_TIMEOUT_MS = previous.timeoutMs;
         if (previous.maxResponseBytes === undefined)
            delete process.env.METABASE_PROXY_MAX_RESPONSE_BYTES;
         else
            process.env.METABASE_PROXY_MAX_RESPONSE_BYTES =
               previous.maxResponseBytes;
      }
   });

   it('forwards successful backend envelopes without changing their body or status', async () => {
      const previous = {
         timeoutMs: process.env.METABASE_PROXY_TIMEOUT_MS,
         maxResponseBytes: process.env.METABASE_PROXY_MAX_RESPONSE_BYTES
      };
      process.env.METABASE_PROXY_TIMEOUT_MS = '1000';
      process.env.METABASE_PROXY_MAX_RESPONSE_BYTES = '4096';
      const upstreamBody = Buffer.from(
         JSON.stringify({ responseCode: 0, response: { bank: 'sample' } })
      );
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(
         new Response(upstreamBody, {
            status: 200,
            headers: { 'content-type': 'application/json' }
         })
      );
      const responseMock = {
         setHeader: jest.fn(),
         status: jest.fn(),
         send: jest.fn()
      };
      const response = responseMock as unknown as Response;

      try {
         await controller({
            auth: {
               metapodAccessToken: jest.fn().mockResolvedValue('upstream-token')
            }
         }).forward(
            { microserviceKey: 'metapay', version: 'v1', path: 'cards/bank' },
            request(),
            response
         );

         expect(responseMock.status).toHaveBeenCalledWith(200);
         expect(responseMock.send).toHaveBeenCalledWith(upstreamBody);
      } finally {
         if (previous.timeoutMs === undefined)
            delete process.env.METABASE_PROXY_TIMEOUT_MS;
         else process.env.METABASE_PROXY_TIMEOUT_MS = previous.timeoutMs;
         if (previous.maxResponseBytes === undefined)
            delete process.env.METABASE_PROXY_MAX_RESPONSE_BYTES;
         else
            process.env.METABASE_PROXY_MAX_RESPONSE_BYTES =
               previous.maxResponseBytes;
      }
   });

   it('forwards the resolved client and keeps BFF security headers from upstream', async () => {
      const previous = {
         timeoutMs: process.env.METABASE_PROXY_TIMEOUT_MS,
         maxResponseBytes: process.env.METABASE_PROXY_MAX_RESPONSE_BYTES
      };
      process.env.METABASE_PROXY_TIMEOUT_MS = '1000';
      process.env.METABASE_PROXY_MAX_RESPONSE_BYTES = '4096';
      const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
         new Response('{"responseCode":0}', {
            status: 200,
            headers: {
               'content-type': 'application/json',
               etag: 'W/"1"',
               'content-security-policy': 'frame-ancestors *',
               'cross-origin-resource-policy': 'cross-origin',
               'x-frame-options': 'ALLOWALL',
               'strict-transport-security': 'max-age=0'
            }
         })
      );
      const responseMock = {
         setHeader: jest.fn(),
         status: jest.fn(),
         send: jest.fn()
      };
      // Express has already resolved these behind the trusted gateway; the
      // raw client headers below are spoofing attempts and must not pass.
      const serviceRequest = Object.assign(request(), {
         ip: '::ffff:203.0.113.7',
         protocol: 'https',
         hostname: 'app.metabank724.com'
      });
      serviceRequest.headers['x-forwarded-for'] = '1.1.1.1';
      serviceRequest.headers['x-real-ip'] = '1.1.1.1';
      serviceRequest.headers['user-agent'] = 'MetaBank/1.0 (Android 14)';

      try {
         await controller({
            auth: {
               metapodAccessToken: jest.fn().mockResolvedValue('upstream-token')
            }
         }).forward(
            { microserviceKey: 'metapay', version: 'v1', path: 'cards/bank' },
            serviceRequest,
            responseMock as unknown as Response
         );

         const upstreamHeaders = new Headers(
            fetchMock.mock.calls[0]?.[1]?.headers
         );
         expect(upstreamHeaders.get('x-forwarded-for')).toBe('203.0.113.7');
         expect(upstreamHeaders.get('x-real-ip')).toBe('203.0.113.7');
         expect(upstreamHeaders.get('x-forwarded-proto')).toBe('https');
         expect(upstreamHeaders.get('x-forwarded-host')).toBe(
            'app.metabank724.com'
         );
         expect(upstreamHeaders.get('forwarded')).toBe(
            'for="203.0.113.7";proto=https;host="app.metabank724.com"'
         );
         expect(upstreamHeaders.get('user-agent')).toBe(
            'MetaBank/1.0 (Android 14)'
         );

         const forwarded = responseMock.setHeader.mock.calls.map(([name]) =>
            String(name).toLowerCase()
         );
         expect(forwarded).toEqual(
            expect.arrayContaining(['content-type', 'etag'])
         );
         for (const name of [
            'content-security-policy',
            'cross-origin-resource-policy',
            'x-frame-options',
            'strict-transport-security'
         ]) {
            expect(forwarded).not.toContain(name);
         }
      } finally {
         if (previous.timeoutMs === undefined)
            delete process.env.METABASE_PROXY_TIMEOUT_MS;
         else process.env.METABASE_PROXY_TIMEOUT_MS = previous.timeoutMs;
         if (previous.maxResponseBytes === undefined)
            delete process.env.METABASE_PROXY_MAX_RESPONSE_BYTES;
         else
            process.env.METABASE_PROXY_MAX_RESPONSE_BYTES =
               previous.maxResponseBytes;
      }
   });

   it('answers an APISIX openid-connect rejection with the JSON error envelope', async () => {
      const previous = {
         timeoutMs: process.env.METABASE_PROXY_TIMEOUT_MS,
         maxResponseBytes: process.env.METABASE_PROXY_MAX_RESPONSE_BYTES
      };
      process.env.METABASE_PROXY_TIMEOUT_MS = '1000';
      process.env.METABASE_PROXY_MAX_RESPONSE_BYTES = '1024';
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(
         new Response('<html>401 Authorization Required</html>', {
            status: 401,
            headers: {
               'content-type': 'text/html',
               'www-authenticate':
                  'Bearer realm="apisix", error="invalid_token", error_description="expired"'
            }
         })
      );
      const responseMock = {
         setHeader: jest.fn(),
         status: jest.fn(),
         send: jest.fn()
      };

      try {
         await controller({
            auth: { metapodAccessToken: jest.fn().mockResolvedValue('token') },
            logger: { debug: jest.fn(), log: jest.fn(), warn: jest.fn() }
         }).forward(
            { microserviceKey: 'metapay', version: 'v1', path: 'transfers' },
            request(),
            responseMock as unknown as Response
         );

         expect(responseMock.status).toHaveBeenCalledWith(401);
         expect(responseMock.setHeader).toHaveBeenLastCalledWith(
            'content-type',
            'application/json; charset=utf-8'
         );
         expect(responseMock.setHeader).not.toHaveBeenCalledWith(
            'www-authenticate',
            expect.anything()
         );
         expect(responseMock.send).toHaveBeenCalledWith(
            expect.objectContaining({
               success: false,
               code: 'upstream_token_invalid'
            })
         );
      } finally {
         if (previous.timeoutMs === undefined)
            delete process.env.METABASE_PROXY_TIMEOUT_MS;
         else process.env.METABASE_PROXY_TIMEOUT_MS = previous.timeoutMs;
         if (previous.maxResponseBytes === undefined)
            delete process.env.METABASE_PROXY_MAX_RESPONSE_BYTES;
         else
            process.env.METABASE_PROXY_MAX_RESPONSE_BYTES =
               previous.maxResponseBytes;
      }
   });

   it('streams multipart uploads without parsing or rebuilding the body', async () => {
      const previous = {
         timeoutMs: process.env.METABASE_PROXY_TIMEOUT_MS,
         maxResponseBytes: process.env.METABASE_PROXY_MAX_RESPONSE_BYTES
      };
      process.env.METABASE_PROXY_TIMEOUT_MS = '1000';
      process.env.METABASE_PROXY_MAX_RESPONSE_BYTES = '1024';
      const fetchMock = jest
         .spyOn(globalThis, 'fetch')
         .mockResolvedValue(new Response('{}', { status: 200 }));
      const response = {
         setHeader: jest.fn(),
         status: jest.fn(),
         send: jest.fn()
      } as unknown as Response;
      const boundary = '----metabase-upload-boundary';
      const uploadStream = Readable.from([
         Buffer.from(`--${boundary}\r\nvideo-bytes\r\n--${boundary}--\r\n`)
      ]) as unknown as RequestWithUser;
      Object.assign(uploadStream, request('POST'), {
         headers: {
            'content-type': `multipart/form-data; boundary=${boundary}`
         }
      });

      try {
         await controller({
            auth: {
               metapodAccessToken: jest.fn().mockResolvedValue('upstream-token')
            },
            contracts: {
               activePolicyForService: jest.fn().mockResolvedValue({
                  widgetIds: ['ekyc-widget'],
                  methods: ['POST']
               })
            }
         }).forward(
            {
               microserviceKey: 'metapay',
               version: 'v1',
               path: 'files/upload'
            },
            uploadStream,
            response
         );

         const init = fetchMock.mock.calls[0]?.[1] as RequestInit & {
            duplex?: string;
         };
         const headers = init.headers as Headers;
         expect(init.body).toBe(uploadStream);
         expect(init.duplex).toBe('half');
         expect(headers.get('content-type')).toBe(
            `multipart/form-data; boundary=${boundary}`
         );
      } finally {
         if (previous.timeoutMs === undefined)
            delete process.env.METABASE_PROXY_TIMEOUT_MS;
         else process.env.METABASE_PROXY_TIMEOUT_MS = previous.timeoutMs;
         if (previous.maxResponseBytes === undefined)
            delete process.env.METABASE_PROXY_MAX_RESPONSE_BYTES;
         else
            process.env.METABASE_PROXY_MAX_RESPONSE_BYTES =
               previous.maxResponseBytes;
      }
   });
});
