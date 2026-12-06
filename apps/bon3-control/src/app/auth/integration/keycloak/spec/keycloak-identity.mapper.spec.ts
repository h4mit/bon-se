import { keycloakClient, useFakeKeycloak } from './keycloak.test-helpers';

describe('Keycloak profile identity', () => {
   useFakeKeycloak();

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

      await keycloakClient().profile('real-user-token');

      const [, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(options?.headers).toHaveProperty(
         'x-bon3-access-token',
         'real-user-token'
      );
   });

   it('maps the documented /me profile into portal identity and capabilities', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: {
                  id: 'user-1',
                  phone: '09121234567',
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
         keycloakClient().profileResult('verified-user-token')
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

      const result = await keycloakClient().profileResult('token', {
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
         'https://keycloak.example.test/realms/demo/bon3/me'
      );
   });
});
