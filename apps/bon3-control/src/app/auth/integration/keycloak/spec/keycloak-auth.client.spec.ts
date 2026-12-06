import type {
   NextFunction,
   Request,
   Response as ExpressResponse
} from 'express';
import { requestContextMiddleware } from '../../../../observability/request-context/middleware/request-context.middleware';
import { keycloakClient, useFakeKeycloak } from './keycloak.test-helpers';

describe('KeycloakAuthClient login and session', () => {
   useFakeKeycloak();

   it('sends username/password with confidential client authentication', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: { challenge_id: 'challenge-1' }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         keycloakClient().startLogin('metabank', {
            username: '09121234567',
            password: 'safe-password'
         })
      ).resolves.toEqual({
         challengeId: 'challenge-1',
         expiresIn: 120,
         otpLength: 5
      });

      const [, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(options?.redirect).toBe('error');
      expect(options?.headers).not.toHaveProperty('x-bon3-access-token');
      expect(JSON.parse(String(options?.body))).toEqual({
         project: 'metabank',
         username: '09121234567',
         password: 'safe-password'
      });
   });

   it('forwards the end-user IP so Keycloak can rate-limit login attempts', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(
            new Response(
               JSON.stringify({ success: true, data: { challenge_id: 'c-1' } }),
               { status: 200, headers: { 'content-type': 'application/json' } }
            )
         );
      const req = {
         ip: '198.51.100.24',
         protocol: 'https',
         hostname: 'portal.example.test',
         headers: { 'user-agent': 'Mozilla/5.0' }
      } as unknown as Request;

      await new Promise<void>((resolve, reject) => {
         requestContextMiddleware(
            req,
            { setHeader: jest.fn() } as unknown as ExpressResponse,
            (() => {
               keycloakClient()
                  .startLogin('metabank', {
                     username: '09121234567',
                     password: 'safe-password'
                  })
                  .then(() => resolve(), reject);
            }) as NextFunction
         );
      });

      const [, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(options?.headers).toMatchObject({
         'x-forwarded-for': '198.51.100.24',
         'x-real-ip': '198.51.100.24',
         'x-forwarded-proto': 'https',
         'x-forwarded-host': 'portal.example.test',
         'user-agent': 'Mozilla/5.0',
         authorization: `Basic ${Buffer.from('test-client:test-client-secret').toString('base64')}`
      });
   });

   it('sends challenge_id in the resend body without a user token', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
         })
      );

      await keycloakClient().resendOtp('challenge-1');

      const [, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(options?.headers).not.toHaveProperty('x-bon3-access-token');
      expect(JSON.parse(String(options?.body))).toEqual({
         challenge_id: 'challenge-1'
      });
   });

   it('verifies login OTP without calling /me', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: {
                  subject: 'user-1',
                  phone: '09121234567',
                  access_token: 'access-token',
                  refresh_token: 'refresh-token',
                  expires_in: 300,
                  refresh_expires_in: 1800,
                  token_type: 'Bearer'
               }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         keycloakClient().verifyOtp('login-challenge', '12345')
      ).resolves.toMatchObject({
         kind: 'tokens',
         tokens: { accessToken: 'access-token', refreshToken: 'refresh-token' }
      });

      expect(global.fetch).toHaveBeenCalledTimes(1);
      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/auth/verify'
      );
      expect(options?.headers).not.toHaveProperty('x-bon3-access-token');
      expect(JSON.parse(String(options?.body))).toEqual({
         challenge_id: 'login-challenge',
         otp: '12345'
      });
   });

   it('returns the one-time token when the first login must change the password', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: {
                  password_change_required: true,
                  password_change_token: 'change-token',
                  expires_in: 300
               }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         keycloakClient().verifyOtp('login-challenge', '12345')
      ).resolves.toEqual({
         kind: 'password_change_required',
         passwordChangeToken: 'change-token',
         expiresIn: 300
      });
   });

   it('rejects a forced password change without its token', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: { password_change_required: true, expires_in: 300 }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         keycloakClient().verifyOtp('login-challenge', '12345')
      ).rejects.toThrow('keycloak_password_change_token_missing');
   });

   it('sets the first password with the one-time token and no bearer token', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
         })
      );

      await keycloakClient().setFirstPassword('change-token', 'NewPass123!');

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/auth/password/first'
      );
      expect(options?.headers).not.toHaveProperty('x-bon3-access-token');
      expect(JSON.parse(String(options?.body))).toEqual({
         password_change_token: 'change-token',
         password: 'NewPass123!'
      });
   });

   it('changes password with the access token and exact Keycloak fields', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
         })
      );

      await keycloakClient().changePassword('access-token', {
         oldPassword: 'old-password',
         newPassword: 'new-password',
         newPasswordConfirmation: 'new-password'
      });

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/me/change-password'
      );
      expect(options?.headers).toHaveProperty(
         'x-bon3-access-token',
         'access-token'
      );
      expect(JSON.parse(String(options?.body))).toEqual({
         old_password: 'old-password',
         new_password: 'new-password',
         new_password_confirmation: 'new-password'
      });
   });

   it('checks the current users credentials with the access token', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
         })
      );

      await keycloakClient().checkCredentials('access-token', {
         username: 'portal-user',
         password: 'StrongPass123!'
      });

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/bon3/me/check-credentials'
      );
      expect(options?.headers).toHaveProperty(
         'x-bon3-access-token',
         'access-token'
      );
      expect(JSON.parse(String(options?.body))).toEqual({
         username: 'portal-user',
         password: 'StrongPass123!'
      });
   });

   it('refreshes a server-held token through the OIDC token endpoint', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         Response.json({
            access_token: 'next-access',
            refresh_token: 'next-refresh',
            expires_in: 300,
            refresh_expires_in: 1800,
            token_type: 'Bearer'
         })
      );
      await expect(
         keycloakClient().refresh('refresh-token')
      ).resolves.toMatchObject({
         accessToken: 'next-access',
         refreshToken: 'next-refresh'
      });

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/protocol/openid-connect/token'
      );
      expect(options?.headers).toMatchObject({
         'content-type': 'application/x-www-form-urlencoded',
         authorization: `Basic ${Buffer.from('test-client:test-client-secret').toString('base64')}`
      });
      expect(
         Object.fromEntries(new URLSearchParams(String(options?.body)))
      ).toEqual({
         grant_type: 'refresh_token',
         refresh_token: 'refresh-token'
      });
   });

   it('posts the refresh token to logout and accepts an empty response', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(new Response(null, { status: 204 }));
      await expect(
         keycloakClient().logout('refresh-token')
      ).resolves.toBeUndefined();

      const [url, options] = jest.mocked(global.fetch).mock.calls[0];
      expect(url).toBe(
         'https://keycloak.example.test/realms/demo/protocol/openid-connect/logout'
      );
      expect(options?.headers).not.toHaveProperty('x-bon3-access-token');
      expect(
         Object.fromEntries(new URLSearchParams(String(options?.body)))
      ).toEqual({
         refresh_token: 'refresh-token'
      });
   });
});
