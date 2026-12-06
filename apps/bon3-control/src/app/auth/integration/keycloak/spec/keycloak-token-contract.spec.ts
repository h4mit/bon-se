import { BadGatewayException } from '@nestjs/common';
import { toTokenSet } from '../helper/keycloak-payload';
import { keycloakClient, useFakeKeycloak } from './keycloak.test-helpers';

/** The Keycloak verify/refresh envelope as returned in production. */
function tokenEnvelope(data: Record<string, unknown>): Response {
   return new Response(
      JSON.stringify({
         code: 200,
         data,
         error: null,
         requestId: 'cceedb69-9668-40ff-b255-0cd03dd2aeb1',
         success: true
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
   );
}

const contractTokens = {
   subject: 'user-1',
   phone: '09121234567',
   access_token: 'access-token',
   refresh_token: 'refresh-token',
   expires_in: 1200,
   token_type: 'Bearer',
   refresh_expires_in: 1800
};

describe('Keycloak token contract', () => {
   useFakeKeycloak();

   it('maps the verify response including token_type and refresh_expires_in', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(tokenEnvelope(contractTokens));

      await expect(
         keycloakClient().verifyOtp('login-challenge', '12345')
      ).resolves.toEqual({
         kind: 'tokens',
         subject: 'user-1',
         phone: '09121234567',
         tokens: {
            accessToken: 'access-token',
            refreshToken: 'refresh-token',
            expiresIn: 1200,
            refreshExpiresIn: 1800,
            tokenType: 'Bearer',
            idToken: undefined,
            scope: undefined
         }
      });
   });

   it('maps the OIDC refresh response', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(Response.json(contractTokens));

      await expect(
         keycloakClient().refresh('refresh-token')
      ).resolves.toMatchObject({
         expiresIn: 1200,
         refreshExpiresIn: 1800,
         tokenType: 'Bearer'
      });
   });

   it('rejects a token type the proxy cannot present', () => {
      expect(() =>
         toTokenSet({ ...contractTokens, token_type: 'DPoP' })
      ).toThrow('keycloak_token_contract_invalid');
   });

   it.each(['expires_in', 'refresh_expires_in', 'token_type'])(
      'rejects a response without %s instead of guessing it',
      field => {
         const payload: Record<string, unknown> = { ...contractTokens };
         delete payload[field];

         expect(() => toTokenSet(payload)).toThrow(
            new BadGatewayException('keycloak_token_contract_invalid')
         );
      }
   );

   it.each([
      ['expires_in', 0],
      ['expires_in', '1200'],
      ['refresh_expires_in', -1],
      ['refresh_expires_in', null],
      ['token_type', ''],
      ['token_type', '   '],
      ['token_type', 1]
   ])('rejects an invalid %s value (%p)', (field, value) => {
      expect(() => toTokenSet({ ...contractTokens, [field]: value })).toThrow(
         new BadGatewayException('keycloak_token_contract_invalid')
      );
   });

   it('still reports missing tokens before the lifetime fields', () => {
      expect(() =>
         toTokenSet({ ...contractTokens, access_token: undefined })
      ).toThrow(new BadGatewayException('keycloak_token_missing'));
   });
});
