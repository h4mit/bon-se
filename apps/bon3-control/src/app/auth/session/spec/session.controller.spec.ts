import type { Request, Response } from 'express';
import { CSRF_EXEMPT_KEY } from '../../access/decorator/csrf-exempt.decorator';
import type { AuthCookieService } from '../service/auth-cookie.service';
import type { PortalSessionService } from '../service/portal-session.service';
import { SessionController } from '../controller/session.controller';

describe('SessionController logout', () => {
   const request = {
      headers: {},
      cookies: { b3_session: 'session-1', b3_access: 'access-token' }
   } as unknown as Request;

   it('accepts the fixed widget logout contract without a CSRF header', () => {
      expect(
         Reflect.getMetadata(
            CSRF_EXEMPT_KEY,
            SessionController.prototype.logout
         )
      ).toBe(true);
   });

   it('logs out the session bound to the access cookie', async () => {
      const sessions = { logout: jest.fn().mockResolvedValue(undefined) };
      const cookies = { clearAuth: jest.fn() };
      const controller = new SessionController(
         sessions as unknown as PortalSessionService,
         cookies as unknown as AuthCookieService
      );
      const response = {} as Response;

      await expect(controller.logout(request, response)).resolves.toEqual({
         ok: true
      });
      expect(sessions.logout).toHaveBeenCalledWith('session-1', 'access-token');
      expect(cookies.clearAuth).toHaveBeenCalledWith(response);
   });

   it('still clears the auth cookies when logout fails', async () => {
      const upstreamError = new Error('upstream failed');
      const sessions = { logout: jest.fn().mockRejectedValue(upstreamError) };
      const cookies = { clearAuth: jest.fn() };
      const controller = new SessionController(
         sessions as unknown as PortalSessionService,
         cookies as unknown as AuthCookieService
      );
      const response = {} as Response;

      await expect(controller.logout(request, response)).rejects.toBe(
         upstreamError
      );
      expect(cookies.clearAuth).toHaveBeenCalledWith(response);
   });
});
