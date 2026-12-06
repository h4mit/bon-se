import { keycloakClient, useFakeKeycloak } from './keycloak.test-helpers';

describe('KeycloakAuthClient registration and password reset', () => {
   useFakeKeycloak();

   it('starts password reset with phone and national_code only', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: {
                  challenge_id: 'reset-challenge',
                  expires_in: 90,
                  otp_length: 5
               }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         keycloakClient().startPasswordReset('metabank', {
            phone: '09121234567',
            nationalCode: '0013542710'
         })
      ).resolves.toEqual({
         challengeId: 'reset-challenge',
         expiresIn: 90,
         otpLength: 5
      });

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/auth/password/forgot'
      );
      expect(options?.headers).not.toHaveProperty('x-bon3-access-token');
      expect(JSON.parse(String(options?.body))).toEqual({
         project: 'metabank',
         phone: '09121234567',
         national_code: '0013542710'
      });
   });

   it('starts registration with the exact Postman contract', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: { challenge_id: 'registration-challenge' }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         keycloakClient().startRegistration('metabank', {
            username: '09121234567',
            phone: '09121234567',
            nationalCode: '0013542710',
            password: 'safe-password',
            passwordConfirmation: 'safe-password'
         })
      ).resolves.toEqual({
         challengeId: 'registration-challenge',
         expiresIn: 120,
         otpLength: 5
      });

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/auth/register'
      );
      expect(options?.headers).not.toHaveProperty('x-bon3-access-token');
      expect(JSON.parse(String(options?.body))).toEqual({
         project: 'metabank',
         username: '09121234567',
         mobile: '09121234567',
         password: 'safe-password',
         password_confirmation: 'safe-password',
         national_code: '0013542710'
      });
   });

   it.each([
      ['دعوت Ab-12!', true],
      ['', false]
   ])(
      'forwards referral code %j only when it has a value',
      async (referralCode, forwarded) => {
         jest.mocked(global.fetch).mockResolvedValue(
            new Response(
               JSON.stringify({
                  success: true,
                  data: { challenge_id: 'registration-challenge' }
               }),
               { status: 200, headers: { 'content-type': 'application/json' } }
            )
         );

         await keycloakClient().startRegistration('metabank', {
            username: '09121234567',
            phone: '09121234567',
            nationalCode: '0013542710',
            password: 'safe-password',
            passwordConfirmation: 'safe-password',
            referral_code: referralCode
         });

         const body = JSON.parse(
            String(jest.mocked(global.fetch).mock.calls[0][1]?.body)
         );
         expect(body.referral_code).toBe(forwarded ? referralCode : undefined);
      }
   );

   it('verifies registration with challenge_id and OTP only', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
         })
      );

      await keycloakClient().verifyRegistration(
         'registration-challenge',
         '12345'
      );

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/auth/register/verify'
      );
      expect(JSON.parse(String(options?.body))).toEqual({
         challenge_id: 'registration-challenge',
         otp: '12345'
      });
   });

   it('resends registration OTP using only the challenge', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
         })
      );

      await keycloakClient().resendRegistration('registration-challenge');

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/auth/register/resend'
      );
      expect(JSON.parse(String(options?.body))).toEqual({
         challenge_id: 'registration-challenge'
      });
   });

   it('exchanges reset OTP for a one-time reset token', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: { reset_token: 'one-time-reset', expires_in: 300 }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         keycloakClient().verifyPasswordReset('reset-challenge', '12345')
      ).resolves.toEqual({ resetToken: 'one-time-reset', expiresIn: 300 });

      const [, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(JSON.parse(String(options?.body))).toEqual({
         challenge_id: 'reset-challenge',
         otp: '12345'
      });
   });

   it('resends reset OTP using only the challenge', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
         })
      );

      await keycloakClient().resendPasswordReset('reset-challenge');

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/auth/password/forgot/resend'
      );
      expect(options?.headers).not.toHaveProperty('x-bon3-access-token');
      expect(JSON.parse(String(options?.body))).toEqual({
         challenge_id: 'reset-challenge'
      });
   });

   it('completes password reset with the one-time token', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
         })
      );

      await keycloakClient().completePasswordReset(
         'one-time-reset',
         'safe-new-password'
      );

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/auth/password/forgot/reset'
      );
      expect(JSON.parse(String(options?.body))).toEqual({
         reset_token: 'one-time-reset',
         password: 'safe-new-password'
      });
   });
});
