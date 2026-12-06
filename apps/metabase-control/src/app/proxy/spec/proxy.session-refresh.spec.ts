import type { Response } from 'express';
import { controller, request } from './proxy.test-helpers';

describe('ProxyController session refresh', () => {
   const env = {
      timeoutMs: process.env.METABASE_PROXY_TIMEOUT_MS,
      maxResponseBytes: process.env.METABASE_PROXY_MAX_RESPONSE_BYTES
   };

   beforeEach(() => {
      process.env.METABASE_PROXY_TIMEOUT_MS = '1000';
      process.env.METABASE_PROXY_MAX_RESPONSE_BYTES = '1024';
   });

   afterEach(() => {
      jest.restoreAllMocks();
      process.env.METABASE_PROXY_TIMEOUT_MS = env.timeoutMs;
      process.env.METABASE_PROXY_MAX_RESPONSE_BYTES = env.maxResponseBytes;
   });

   async function forward(options: {
      method: string;
      status: number;
      refreshesSession: boolean;
   }) {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(
         new Response('{"ok":true}', {
            status: options.status,
            headers: { 'content-type': 'application/json' }
         })
      );
      const order: string[] = [];
      const refresh = jest.fn(() => {
         order.push('refresh');
         return Promise.resolve(true);
      });
      const response = {
         setHeader: jest.fn(),
         status: jest.fn(),
         send: jest.fn(() => order.push('send'))
      } as unknown as Response;
      await controller({
         auth: { metapodAccessToken: jest.fn().mockResolvedValue('token') },
         layouts: {
            widgetProxyAccess: jest.fn().mockResolvedValue({
               assigned: true,
               allowed: true,
               anonymousAllowed: false,
               kycDenied: false
            })
         },
         contracts: {
            activePolicyForService: jest.fn().mockResolvedValue({
               widgetIds: ['ekyc-widget'],
               methods: ['GET', 'POST'],
               refreshesSession: options.refreshesSession
            })
         },
         session: { refresh }
      }).forward(
         { microserviceKey: 'metapay', version: 'v1', path: 'kyc/submit' },
         request(options.method),
         response
      );
      return { refresh, order };
   }

   it('reissues the token before answering a successful change', async () => {
      const { refresh, order } = await forward({
         method: 'POST',
         status: 200,
         refreshesSession: true
      });

      expect(refresh).toHaveBeenCalledTimes(1);
      expect(order).toEqual(['refresh', 'send']);
   });

   it.each<[string, string, number, boolean]>([
      ['a read', 'GET', 200, true],
      ['a failed change', 'POST', 400, true],
      ['a service without the flag', 'POST', 200, false]
   ])(
      'leaves the session alone for %s',
      async (_case, method, status, refreshesSession) => {
         const { refresh } = await forward({
            method,
            status,
            refreshesSession
         });

         expect(refresh).not.toHaveBeenCalled();
      }
   );
});
