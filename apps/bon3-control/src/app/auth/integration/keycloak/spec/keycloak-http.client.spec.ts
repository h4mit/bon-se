import { keycloakClient, useFakeKeycloak } from './keycloak.test-helpers';

describe('KeycloakHttpClient upstream errors', () => {
   useFakeKeycloak();

   it.each([400, 401, 403, 409, 422, 429])(
      'preserves HTTP %i and safe correlation only',
      async status => {
         jest
            .mocked(global.fetch)
            .mockResolvedValue(
               Response.json(
                  { error: 'private provider diagnostics' },
                  { status, headers: { 'x-request-id': 'request-1' } }
               )
            );
         await expect(
            keycloakClient().resendOtp('challenge-1')
         ).rejects.toMatchObject({
            status,
            upstreamMessage: undefined,
            upstreamCode: undefined,
            upstreamDetails: {
               source: 'keycloak',
               statusCode: status,
               requestId: 'request-1'
            }
         });
      }
   );

   it('expires the BFF session when Keycloak rejects a rotated or revoked grant', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(
            Response.json(
               { error: 'invalid_grant', error_description: 'private' },
               { status: 400 }
            )
         );
      await expect(
         keycloakClient().refresh('rotated-refresh-token')
      ).rejects.toMatchObject({
         status: 401,
         message: 'invalid_session'
      });
   });

   it('bounds the decoded response even without a content-length header', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(new Response('x'.repeat(1024 * 1024 + 1)));
      await expect(keycloakClient().profile('access-token')).rejects.toThrow(
         'keycloak_response_too_large'
      );
   });

   it('rejects an unsuccessful operation in a 200 envelope', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(Response.json({ success: false, data: null }));
      await expect(keycloakClient().resendOtp('challenge-1')).rejects.toThrow(
         'keycloak_response_invalid'
      );
   });

   it('maps an aborted request to a gateway timeout', async () => {
      const aborted = new Error('aborted');
      aborted.name = 'AbortError';
      jest.mocked(global.fetch).mockRejectedValue(aborted);
      await expect(
         keycloakClient().resendOtp('challenge-1')
      ).rejects.toMatchObject({ status: 504 });
   });
});
