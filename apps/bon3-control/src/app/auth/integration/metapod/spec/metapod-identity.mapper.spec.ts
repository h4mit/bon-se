import type { Response } from 'express';
import { metapodClient, useFakeMetapod } from './metapod.test-helpers';

describe('Metapod profile identity', () => {
   useFakeMetapod();

   it('uses the real user access token only for /me', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({ success: true, data: { id: 'user-1' } }),
            {
               status: 200,
               headers: { 'content-type': 'application/json' }
            }
         )
      );

      await metapodClient().profile('real-user-token');

      const [, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(options?.headers).toHaveProperty(
         'authorization',
         'Bearer real-user-token'
      );
   });

   it('maps the documented /me profile into portal identity and capabilities', async () => {
      const claims = Buffer.from(
         JSON.stringify({ sub: 'user-1', phone_number: '09121234567' })
      ).toString('base64url');
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: {
                  id: 'user-1',
                  username: '09121234567',
                  kyc_level: 'verified',
                  roles: ['teller'],
                  branches: ['/branches/region-north/br-0113'],
                  permissions: {
                     widget: {
                        'loan-approve-widget': ['view', 'interact']
                     },
                     page: { 'loans-dashboard': ['view'] }
                  }
               }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         metapodClient().profileResult(`header.${claims}.signature`)
      ).resolves.toMatchObject({
         identity: {
            subject: 'user-1',
            phone: '09121234567',
            roles: ['teller'],
            kycLevel: 'verified',
            groups: ['/branches/region-north/br-0113'],
            permissions: [
               'page:loans-dashboard:view',
               'widget:loan-approve-widget:view',
               'widget:loan-approve-widget:interact',
               'pages.read'
            ]
         }
      });
   });

   it('uses a portal profile policy for MetaTi has_account', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: {
                  id: 'child-1',
                  username: 'afshin',
                  attributes: {
                     mobile: '09124587573',
                     has_account: 'false'
                  }
               }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      const result = await metapodClient().profileResult('token', {
         endpointPath: '/api/metapod/v1/metati/me/profile',
         decisionPath: 'attributes.has_account',
         registeredValues: ['false'],
         verifiedValues: ['true']
      });

      expect(result.identity).toMatchObject({
         subject: 'child-1',
         phone: '09124587573',
         kycLevel: 'registered'
      });
      expect(jest.mocked(global.fetch).mock.calls[0]?.[0]).toBe(
         'https://metapod.example.test/api/metapod/v1/metati/me/profile'
      );
   });
});
