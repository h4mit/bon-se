import type { Request, Response } from 'express';
import type { AuthCookieService } from '../service/auth-cookie.service';
import { PortalAuthController } from '../controller/portal-auth.controller';
import { PortalProjectPipe } from '../pipe/portal-project.pipe';
import type { PortalSessionService } from '../service/portal-session.service';

function setup() {
   const sessions = {
      logoutFromPortal: jest.fn().mockResolvedValue(undefined),
      recoverSessionId: jest.fn().mockResolvedValue('session-1'),
      profile: jest.fn().mockResolvedValue({
         body: { phone: '09124587573' },
         accessToken: 'hydrated-access'
      }),
      changePassword: jest.fn().mockResolvedValue(undefined),
      checkCredentials: jest.fn().mockResolvedValue(undefined),
      completeLogin: jest.fn().mockResolvedValue({
         kind: 'password_change_required',
         passwordChangeToken: 'change-token',
         expiresIn: 300
      }),
      setFirstPassword: jest.fn().mockResolvedValue(undefined)
   };
   const cookies = {
      clearAuth: jest.fn(),
      preventCaching: jest.fn(),
      loginChallenge: jest.fn().mockReturnValue({
         challengeId: 'login-challenge',
         loginIdentifier: '0099000016',
         portalName: 'internetbank'
      }),
      clearLoginChallenge: jest.fn(),
      setPasswordChange: jest.fn(),
      passwordChange: jest.fn().mockReturnValue({
         passwordChangeToken: 'change-token',
         portalName: 'internetbank'
      }),
      clearPasswordChange: jest.fn(),
      newCsrfToken: jest.fn().mockReturnValue('csrf'),
      setSession: jest.fn(),
      setAccess: jest.fn()
   };
   const controller = new PortalAuthController(
      sessions as unknown as PortalSessionService,
      cookies as unknown as AuthCookieService,
      new PortalProjectPipe()
   );
   return { controller, sessions, cookies };
}

const portalUser = {
   authSource: 'portal',
   phone: '09124587573',
   roles: [],
   permissions: [],
   exp: Math.floor(Date.now() / 1000) + 3600
};

describe('PortalAuthController', () => {
   it('clears cookies only after revoking the verified portal session', async () => {
      const { controller, sessions, cookies } = setup();
      const request = {
         user: portalUser,
         cookies: { b3_session: 'session-1', b3_access: 'bound' }
      } as unknown as Request;
      const response = {} as Response;
      sessions.logoutFromPortal.mockRejectedValueOnce(
         new Error('invalid_session')
      );
      await expect(
         controller.logout('other', request, response)
      ).rejects.toThrow('invalid_session');
      expect(cookies.clearAuth).not.toHaveBeenCalled();
      await expect(
         controller.logout('retail', request, response)
      ).resolves.toEqual({ ok: true });
      expect(sessions.logoutFromPortal).toHaveBeenCalledWith(
         'session-1',
         'bound',
         'retail'
      );
      expect(cookies.clearAuth).toHaveBeenCalledWith(response);
   });

   it('keeps a Control Portal login outside widget logout', async () => {
      const { controller, sessions, cookies } = setup();
      const request = {
         user: { authSource: 'control' },
         cookies: { b3_access: 'control' }
      } as unknown as Request;
      await expect(
         controller.logout('retail', request, {} as Response)
      ).rejects.toThrow('invalid_session');
      expect(sessions.logoutFromPortal).not.toHaveBeenCalled();
      expect(cookies.clearAuth).not.toHaveBeenCalled();
   });
   it('recovers a portal session when only its access cookie remains', async () => {
      const { controller, sessions, cookies } = setup();
      const request = {
         cookies: { b3_access: 'pending-access' },
         user: portalUser
      } as unknown as Request;

      await expect(controller.me(request, {} as Response)).resolves.toEqual({
         phone: '09124587573'
      });
      expect(sessions.recoverSessionId).toHaveBeenCalledWith(
         portalUser,
         'pending-access'
      );
      expect(cookies.setSession).toHaveBeenCalledWith(
         expect.anything(),
         'pending-access',
         'csrf',
         'session-1',
         expect.any(Number)
      );
      expect(sessions.profile).toHaveBeenCalledWith('session-1');
      expect(cookies.setAccess).toHaveBeenCalledWith(
         expect.anything(),
         'hydrated-access'
      );
   });

   it('answers a refresh without a session before checking CSRF', async () => {
      const { controller } = setup();
      const request = { cookies: {}, headers: {} } as unknown as Request;

      await expect(
         controller.refresh(request, {
            setHeader: jest.fn()
         } as unknown as Response)
      ).rejects.toThrow('missing_session');
   });

   it('still rejects a session refresh with a wrong CSRF token', async () => {
      const { controller } = setup();
      const request = {
         cookies: { b3_session: 'session-1', b3_csrf: 'real' },
         headers: { 'x-csrf-token': 'forged' }
      } as unknown as Request;

      await expect(
         controller.refresh(request, {
            setHeader: jest.fn()
         } as unknown as Response)
      ).rejects.toThrow('csrf_invalid');
   });

   it('refuses the profile when no session can be recovered', async () => {
      const { controller, sessions } = setup();
      sessions.recoverSessionId.mockResolvedValue(null);
      const request = {
         cookies: { b3_access: 'control-access' },
         user: { ...portalUser, authSource: 'control' }
      } as unknown as Request;

      await expect(controller.me(request, {} as Response)).rejects.toThrow(
         'missing_session'
      );
      expect(sessions.profile).not.toHaveBeenCalled();
   });

   it('changes the portal password of the current session', async () => {
      const { controller, sessions, cookies } = setup();
      const response = {} as Response;
      const body = {
         oldPassword: 'OldPassword1!',
         newPassword: 'NewPassword1!',
         newPasswordConfirmation: 'NewPassword1!'
      };

      await expect(
         controller.changePassword(
            { cookies: { b3_session: 'session-1' } } as unknown as Request,
            body,
            response
         )
      ).resolves.toEqual({ ok: true });
      expect(sessions.changePassword).toHaveBeenCalledWith('session-1', body);
      expect(cookies.preventCaching).toHaveBeenCalledWith(response);
   });

   it('checks credentials against the Keycloak identity of the current session', async () => {
      const { controller, sessions, cookies } = setup();
      const response = {} as Response;
      const body = { username: 'portal-user', password: 'StrongPass123!' };

      await expect(
         controller.checkCredentials(
            'bon3',
            { cookies: { b3_session: 'session-1' } } as unknown as Request,
            body,
            response
         )
      ).resolves.toEqual({ ok: true });
      expect(sessions.checkCredentials).toHaveBeenCalledWith(
         'session-1',
         'bon3',
         body
      );
      expect(cookies.preventCaching).toHaveBeenCalledWith(response);
   });

   it('refuses credential checks without a portal session', async () => {
      const { controller, sessions } = setup();

      await expect(
         controller.checkCredentials(
            'bon3',
            { cookies: {} } as unknown as Request,
            { username: 'portal-user', password: 'StrongPass123!' },
            {} as Response
         )
      ).rejects.toThrow('missing_session');
      expect(sessions.checkCredentials).not.toHaveBeenCalled();
   });

   it('asks for the first password instead of opening a session', async () => {
      const { controller, cookies } = setup();
      const request = {
         cookies: {},
         headers: {},
         socket: { remoteAddress: '127.0.0.1' }
      } as unknown as Request;
      const response = {} as Response;

      await expect(
         controller.verifyOtp(request, { otp: '00000' }, response)
      ).resolves.toEqual({
         ok: true,
         passwordChangeRequired: true,
         expiresIn: 300
      });
      expect(cookies.setPasswordChange).toHaveBeenCalledWith(
         response,
         { passwordChangeToken: 'change-token', portalName: 'internetbank' },
         300
      );
      expect(cookies.clearLoginChallenge).toHaveBeenCalledWith(response);
      expect(cookies.setSession).not.toHaveBeenCalled();
   });

   it('sets the first password with the sealed one-time token', async () => {
      const { controller, sessions, cookies } = setup();
      const response = {} as Response;
      const body = {
         password: 'NewPassword1!',
         passwordConfirmation: 'NewPassword1!'
      };

      await expect(
         controller.firstPassword(
            'internetbank',
            { cookies: {} } as unknown as Request,
            body,
            response
         )
      ).resolves.toEqual({ ok: true });
      expect(sessions.setFirstPassword).toHaveBeenCalledWith(
         'change-token',
         body
      );
      expect(cookies.clearPasswordChange).toHaveBeenCalledWith(response);
   });

   it('refuses a first password started on another portal', async () => {
      const { controller, sessions } = setup();

      await expect(
         controller.firstPassword(
            'bon3',
            { cookies: {} } as unknown as Request,
            {
               password: 'NewPassword1!',
               passwordConfirmation: 'NewPassword1!'
            },
            {} as Response
         )
      ).rejects.toThrow('invalid_password_change');
      expect(sessions.setFirstPassword).not.toHaveBeenCalled();
   });
});
