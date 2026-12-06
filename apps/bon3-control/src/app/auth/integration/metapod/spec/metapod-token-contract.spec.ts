import { BadGatewayException } from '@nestjs/common';
import { toTokenSet } from '../helper/metapod-payload';
import { metapodClient, useFakeMetapod } from './metapod.test-helpers';

/** The Metapod verify/refresh envelope as returned in production. */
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
   access_token: 'access-token',
   refresh_token: 'refresh-token',
   expires_in: 1200,
   token_type: 'Bearer',
   refresh_expires_in: 1800
};

describe('Metapod token contract', () => {
   useFakeMetapod();

   it('maps the verify response including token_type and refresh_expires_in', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(tokenEnvelope(contractTokens));

      await expect(
         metapodClient().verifyOtp('login-challenge', '12345')
      ).resolves.toEqual({
         kind: 'tokens',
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

   it('maps the refresh response with the same contract', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(tokenEnvelope(contractTokens));

      await expect(
         metapodClient().refresh('refresh-token')
      ).resolves.toMatchObject({
         expiresIn: 1200,
         refreshExpiresIn: 1800,
         tokenType: 'Bearer'
      });
   });

   it('passes through a token type other than Bearer unchanged', () => {
      expect(
         toTokenSet({ ...contractTokens, token_type: 'DPoP' }).tokenType
      ).toBe('DPoP');
   });

   it.each(['expires_in', 'refresh_expires_in', 'token_type'])(
      'rejects a response without %s instead of guessing it',
      field => {
         const payload: Record<string, unknown> = { ...contractTokens };
         delete payload[field];

         expect(() => toTokenSet(payload)).toThrow(
            new BadGatewayException('metapod_token_contract_invalid')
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
         new BadGatewayException('metapod_token_contract_invalid')
      );
   });

   it('still reports missing tokens before the lifetime fields', () => {
      expect(() =>
         toTokenSet({ ...contractTokens, access_token: undefined })
      ).toThrow(new BadGatewayException('metapod_token_missing'));
   });
});
