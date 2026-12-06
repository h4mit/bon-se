import type { Response } from 'express';
import { PUBLIC_KEY } from '../../auth/access/decorator/public.decorator';
import { ProxyController } from '../controller/proxy.controller';
import { controller, request } from './proxy.test-helpers';

describe('ProxyController service access', () => {
   afterEach(() => jest.restoreAllMocks());

   it.each([
      'forwardPublicMetadocImageDownload',
      'forwardPublicMetadocFileDownload'
   ] as const)('marks %s as public', method => {
      expect(
         Reflect.getMetadata(PUBLIC_KEY, ProxyController.prototype[method])
      ).toBe(true);
   });

   it('lets the generic proxy evaluate authentication from widget policy', () => {
      expect(
         Reflect.getMetadata(PUBLIC_KEY, ProxyController.prototype.forward)
      ).toBe(true);
      expect(
         Reflect.getMetadata(PUBLIC_KEY, ProxyController.prototype.forwardRoot)
      ).toBe(true);
   });

   it.each(['images', 'files'] as const)(
      'forwards public Metadoc %s downloads without portal or upstream tokens',
      async resource => {
         const previous = {
            timeoutMs: process.env.BON3_PROXY_TIMEOUT_MS,
            maxResponseBytes: process.env.BON3_PROXY_MAX_RESPONSE_BYTES
         };
         process.env.BON3_PROXY_TIMEOUT_MS = '1000';
         process.env.BON3_PROXY_MAX_RESPONSE_BYTES = '1024';
         const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response('asset', {
               status: 200,
               headers: { 'content-type': 'image/png' }
            })
         );
         const tokenLookup = jest.fn();
         const portalLookup = jest.fn();
         const widgetAccessLookup = jest.fn();
         const responseMock = {
            setHeader: jest.fn(),
            status: jest.fn(),
            send: jest.fn()
         };
         const serviceRequest = request();
         serviceRequest.cookies = {};
         serviceRequest.user = undefined;
         serviceRequest.headers.authorization = 'Bearer browser-token';

         try {
            const proxy = controller({
               control: {
                  microservice: jest.fn().mockResolvedValue({
                     key: 'metadoc',
                     url: 'https://metadoc.internal'
                  })
               },
               auth: {
                  metapodAccessToken: tokenLookup,
                  portalName: portalLookup
               },
               layouts: {
                  widgetProxyAccess: widgetAccessLookup
               },
               contracts: {
                  activePolicyForService: jest.fn().mockResolvedValue({
                     widgetIds: [],
                     methods: ['GET']
                  })
               }
            });
            const params = { version: 'v1', refId: 'asset-ref-id' };
            if (resource === 'images') {
               await proxy.forwardPublicMetadocImageDownload(
                  params,
                  serviceRequest,
                  responseMock as unknown as Response
               );
            } else {
               await proxy.forwardPublicMetadocFileDownload(
                  params,
                  serviceRequest,
                  responseMock as unknown as Response
               );
            }

            expect(fetchMock.mock.calls[0]?.[0]).toBe(
               `https://metadoc.internal/api/metadoc/v1/${resource}/download/asset-ref-id`
            );
            const headers = fetchMock.mock.calls[0]?.[1]?.headers as Headers;
            expect(headers.has('authorization')).toBe(false);
            expect(tokenLookup).not.toHaveBeenCalled();
            expect(portalLookup).not.toHaveBeenCalled();
            expect(widgetAccessLookup).not.toHaveBeenCalled();
            expect(responseMock.status).toHaveBeenCalledWith(200);
            expect(responseMock.send).toHaveBeenCalledWith(
               Buffer.from('asset')
            );
         } finally {
            if (previous.timeoutMs === undefined)
               delete process.env.BON3_PROXY_TIMEOUT_MS;
            else process.env.BON3_PROXY_TIMEOUT_MS = previous.timeoutMs;
            if (previous.maxResponseBytes === undefined)
               delete process.env.BON3_PROXY_MAX_RESPONSE_BYTES;
            else
               process.env.BON3_PROXY_MAX_RESPONSE_BYTES =
                  previous.maxResponseBytes;
         }
      }
   );

   it('rejects a backend service with no active widget assignment', async () => {
      await expect(
         controller({
            layouts: {
               widgetProxyAccess: jest.fn().mockResolvedValue({
                  assigned: false,
                  allowed: false,
                  anonymousAllowed: false,
                  kycDenied: false
               })
            }
         }).forward(
            { microserviceKey: 'payments', version: 'v1', path: 'transfers' },
            request(),
            {} as Response
         )
      ).rejects.toMatchObject({
         response: 'portal_service_forbidden',
         status: 403
      });
   });

   it('rejects path traversal before contacting the upstream service', async () => {
      await expect(
         controller().forward(
            {
               microserviceKey: 'payments',
               version: 'v1',
               path: '%2e%2e/secrets'
            },
            request(),
            {} as Response
         )
      ).rejects.toMatchObject({ status: 400 });
   });

   it('rejects a service when none of its assigned widgets is published in the portal', async () => {
      await expect(
         controller({
            layouts: {
               widgetProxyAccess: jest.fn().mockResolvedValue({
                  assigned: false,
                  allowed: false,
                  anonymousAllowed: false,
                  kycDenied: false
               })
            }
         }).forward(
            { microserviceKey: 'payments', version: 'v1', path: 'transfers' },
            request(),
            {} as Response
         )
      ).rejects.toMatchObject({
         response: 'portal_service_forbidden',
         status: 403
      });
   });

   it('rejects a route not granted to any pre-KYC assigned widget', async () => {
      const registeredRequest = request();
      registeredRequest.user = {
         phone: '09121234567',
         roles: [],
         permissions: [],
         kycLevel: 'registered',
         exp: 1
      };

      await expect(
         controller({
            layouts: {
               widgetProxyAccess: jest.fn().mockResolvedValue({
                  assigned: true,
                  allowed: false,
                  anonymousAllowed: false,
                  kycDenied: true
               })
            }
         }).forward(
            { microserviceKey: 'payments', version: 'v1', path: 'transfers' },
            registeredRequest,
            {} as Response
         )
      ).rejects.toMatchObject({ response: 'kyc_required', status: 403 });
   });

   it('rejects a registered-only widget route after eKYC verification', async () => {
      await expect(
         controller({
            layouts: {
               widgetProxyAccess: jest.fn().mockResolvedValue({
                  assigned: true,
                  allowed: false,
                  anonymousAllowed: false,
                  kycDenied: true
               })
            }
         }).forward(
            {
               microserviceKey: 'payments',
               version: 'v1',
               path: 'registration'
            },
            request(),
            {} as Response
         )
      ).rejects.toMatchObject({
         response: 'kyc_level_forbidden',
         status: 403
      });
   });

   it('does not enforce proxy KYC when only layout checks are selected', async () => {
      const canInvokeForKyc = jest.fn().mockResolvedValue(false);
      const serviceRequest = request();
      serviceRequest.cookies = { b3_session: 'session-1' };

      await expect(
         controller({
            layouts: { canInvokeForKyc }
         }).forward(
            { microserviceKey: 'payments', version: 'v1', path: 'transfers' },
            serviceRequest,
            {} as Response
         )
      ).rejects.toMatchObject({
         response: 'metapod_token_missing',
         status: 401
      });
      expect(canInvokeForKyc).not.toHaveBeenCalled();
   });

   it('requires both HttpOnly session cookies before loading the upstream token', async () => {
      const tokenLookup = jest.fn();
      const serviceRequest = request();
      serviceRequest.cookies = { b3_session: 'session-1' };

      await expect(
         controller({
            auth: { metapodAccessToken: tokenLookup }
         }).forward(
            { microserviceKey: 'payments', version: 'v1', path: 'transfers' },
            serviceRequest,
            {} as Response
         )
      ).rejects.toMatchObject({
         response: 'metapod_token_missing',
         status: 401
      });
      expect(tokenLookup).not.toHaveBeenCalled();
   });

   it.each([
      {
         name: 'legacy responseCode envelope',
         body: {
            inputArguments: null,
            response: null,
            responseCode: 1,
            errorDetail: {
               message: 'بانکی با این پیش شماره کارت یافت نشد.',
               stackTrace: null,
               code: null,
               exceptionCode: 'NOT_FOUND'
            }
         },
         message: 'بانکی با این پیش شماره کارت یافت نشد.',
         code: 'NOT_FOUND',
         upstream: {
            statusCode: 200,
            requestId: 'child-request-id',
            code: 'NOT_FOUND',
            responseCode: 1
         }
      },
      {
         name: 'success/error envelope',
         body: {
            requestId: 'service-request-1',
            data: null,
            error: 'خطای داخلی سرویس',
            success: false,
            code: 500
         },
         message: 'خطای داخلی سرویس',
         code: 500,
         upstream: {
            statusCode: 200,
            requestId: 'child-request-id',
            code: 500
         }
      }
   ])('normalizes a 200 $name as a standard business error', async testCase => {
      const previous = {
         timeoutMs: process.env.BON3_PROXY_TIMEOUT_MS,
         maxResponseBytes: process.env.BON3_PROXY_MAX_RESPONSE_BYTES
      };
      process.env.BON3_PROXY_TIMEOUT_MS = '1000';
      process.env.BON3_PROXY_MAX_RESPONSE_BYTES = '4096';
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(
         new Response(JSON.stringify(testCase.body), {
            status: 200,
            headers: {
               'content-type': 'application/json',
               'x-request-id': 'child-request-id'
            }
         })
      );
      const responseMock = {
         setHeader: jest.fn(),
         status: jest.fn(),
         send: jest.fn()
      };
      const response = responseMock as unknown as Response;
      const serviceRequest = request('POST');
      Object.assign(serviceRequest, { path: '/api/payments/v1/cards/bank' });
      serviceRequest.headers['x-accept-language'] = 'fa';
      serviceRequest.headers['content-type'] = 'application/json';
      serviceRequest.body = {
         operation: 'cardLookup',
         retry: false,
         password: 'request-secret',
         cardNumber: '6037991234567890'
      };
      const warn = jest.fn();

      try {
         await controller({
            auth: {
               metapodAccessToken: jest.fn().mockResolvedValue('upstream-token')
            },
            contracts: {
               activePolicyForService: jest.fn().mockResolvedValue({
                  widgetIds: ['transfer-widget'],
                  methods: ['POST']
               })
            },
            logger: { warn }
         }).forward(
            { microserviceKey: 'payments', version: 'v1', path: 'cards/bank' },
            serviceRequest,
            response
         );

         expect(responseMock.status).toHaveBeenCalledWith(422);
         expect(responseMock.send).toHaveBeenCalledWith(
            expect.objectContaining({
               success: false,
               statusCode: 422,
               code: testCase.code,
               message: expect.objectContaining({ fa: testCase.message }),
               details: {
                  source: 'proxy',
                  upstream: testCase.upstream
               }
            })
         );
         expect(warn).toHaveBeenCalledWith(
            expect.objectContaining({
               event: 'proxy.upstream.business_error',
               microserviceKey: 'payments',
               request: expect.objectContaining({
                  method: 'POST',
                  path: '/api/payments/v1/cards/bank',
                  body: {
                     operation: 'cardLookup',
                     retry: false,
                     password: '[REDACTED]',
                     cardNumber: '[REDACTED]'
                  }
               }),
               upstream: expect.objectContaining({
                  host: 'payments.internal',
                  ...testCase.upstream
               })
            })
         );
         expect(JSON.stringify(warn.mock.calls)).not.toContain(
            'request-secret'
         );
         expect(JSON.stringify(warn.mock.calls)).not.toContain(
            '6037991234567890'
         );
      } finally {
         if (previous.timeoutMs === undefined)
            delete process.env.BON3_PROXY_TIMEOUT_MS;
         else process.env.BON3_PROXY_TIMEOUT_MS = previous.timeoutMs;
         if (previous.maxResponseBytes === undefined)
            delete process.env.BON3_PROXY_MAX_RESPONSE_BYTES;
         else
            process.env.BON3_PROXY_MAX_RESPONSE_BYTES =
               previous.maxResponseBytes;
      }
   });
});
