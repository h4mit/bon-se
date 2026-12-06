import { keycloakClient, useFakeKeycloak } from './keycloak.test-helpers';

describe('KeycloakAuthClient project mapping', () => {
   const original = process.env.BON3_KEYCLOAK_PROJECT_MAP;
   useFakeKeycloak();

   beforeEach(() => {
      delete process.env.BON3_KEYCLOAK_PROJECT_MAP;
      jest.mocked(global.fetch).mockImplementation(() =>
         Promise.resolve(
            Response.json({
               success: true,
               data: { challenge_id: 'challenge-1' }
            })
         )
      );
   });

   afterEach(() => {
      if (original === undefined) delete process.env.BON3_KEYCLOAK_PROJECT_MAP;
      else process.env.BON3_KEYCLOAK_PROJECT_MAP = original;
   });

   it('maps the project in each outbound body and catalog query', async () => {
      process.env.BON3_KEYCLOAK_PROJECT_MAP =
         '{"bon3-partner":"provider-project"}';
      const client = keycloakClient();
      const portal = 'bon3-partner';
      await client.startLogin(portal, {
         username: 'test-user',
         password: 'test-password'
      });
      await client.startRegistration(portal, {
         username: 'test-user',
         phone: '09120000000',
         nationalCode: '0023309628',
         password: 'test-password',
         passwordConfirmation: 'test-password'
      });
      await client.startPasswordReset(portal, {
         phone: '09120000000',
         nationalCode: '0023309628'
      });
      await client.forgotUsername(portal, '09120000000');
      await client.permissionCatalog(portal);

      const calls = jest.mocked(global.fetch).mock.calls;
      expect(calls).toHaveLength(5);
      for (const [, options] of calls.slice(0, 4)) {
         expect(JSON.parse(String(options?.body))).toHaveProperty(
            'project',
            'provider-project'
         );
      }
      expect(String(calls[4][0])).toContain('project=provider-project');
   });

   it.each([undefined, '{"bon3-partner":"provider-project"}'])(
      'forwards unconfigured projects unchanged when the map is %s',
      async mapping => {
         if (mapping !== undefined)
            process.env.BON3_KEYCLOAK_PROJECT_MAP = mapping;
         await keycloakClient().startLogin('other-portal', {
            username: 'test-user',
            password: 'test-password'
         });
         const [, options] = jest.mocked(global.fetch).mock.calls[0];
         expect(JSON.parse(String(options?.body))).toHaveProperty(
            'project',
            'other-portal'
         );
      }
   );
});
