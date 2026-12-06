import type { Response } from 'express';
import { PortalUsernameController } from '../controller/portal-username.controller';
import type { KeycloakAuthClient } from '../../integration/keycloak/client/keycloak-auth.client';
import { PortalProjectPipe } from '../../session/pipe/portal-project.pipe';
import type { AuthCookieService } from '../../session/service/auth-cookie.service';
import type { UsernameForgotRequest } from '../types/portal-username.controller.types';

describe('PortalUsernameController', () => {
   const challengeId = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
   const keycloak = {
      forgotUsername: jest.fn().mockResolvedValue({
         challengeId,
         expiresIn: 120,
         otpLength: 5,
         resendAfter: 60
      }),
      verifyForgotUsername: jest.fn().mockResolvedValue(undefined)
   } as unknown as jest.Mocked<KeycloakAuthClient>;
   const cookies = {
      preventCaching: jest.fn(),
      setUsernameForgot: jest.fn(),
      usernameForgotChallenge: jest.fn().mockReturnValue(challengeId),
      clearAuth: jest.fn()
   } as unknown as jest.Mocked<AuthCookieService>;
   const controller = new PortalUsernameController(
      keycloak,
      cookies,
      new PortalProjectPipe()
   );
   const response = {} as Response;
   const request = { cookies: {} } as UsernameForgotRequest;

   beforeEach(() => jest.clearAllMocks());

   it('keeps the challenge id in the sealed cookie, not in the body', async () => {
      await expect(
         controller.forgot('Bon3', { phone: '09121234567' }, response)
      ).resolves.toEqual({ expiresIn: 120, otpLength: 5, resendAfter: 60 });
      expect(keycloak.forgotUsername).toHaveBeenCalledWith(
         'bon3',
         '09121234567'
      );
      expect(cookies.setUsernameForgot).toHaveBeenCalledWith(
         response,
         challengeId,
         120
      );
   });

   it('changes the username and clears the session so the user signs in again', async () => {
      await expect(
         controller.verify(
            request,
            { otp: '12345', username: 'new.username' },
            response
         )
      ).resolves.toEqual({ ok: true });
      expect(keycloak.verifyForgotUsername).toHaveBeenCalledWith(
         challengeId,
         '12345',
         'new.username'
      );
      expect(cookies.clearAuth).toHaveBeenCalledWith(response);
   });

   it('keeps the session when Keycloak rejects the change', async () => {
      keycloak.verifyForgotUsername.mockRejectedValueOnce(new Error('7135'));

      await expect(
         controller.verify(request, { otp: '1', username: 'x' }, response)
      ).rejects.toThrow('7135');
      expect(cookies.clearAuth).not.toHaveBeenCalled();
   });
});
