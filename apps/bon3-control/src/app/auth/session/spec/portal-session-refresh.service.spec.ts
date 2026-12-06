import type { Logger } from '@nestjs/common';
import type { Response } from 'express';
import type { AuthCookieService } from '../service/auth-cookie.service';
import { PortalSessionRefreshService } from '../service/portal-session-refresh.service';
import type { PortalSessionService } from '../service/portal-session.service';

describe('PortalSessionRefreshService', () => {
   const response = {} as Response;

   function setup(profile: jest.Mock) {
      const cookies = { setAccess: jest.fn() };
      const logger = { warn: jest.fn() };
      const service = new PortalSessionRefreshService(
         { profile } as unknown as PortalSessionService,
         cookies as unknown as AuthCookieService,
         logger as unknown as Logger
      );
      return { service, cookies, logger };
   }

   it('sets the reissued access token for a signed-in user', async () => {
      const { service, cookies } = setup(
         jest.fn().mockResolvedValue({ accessToken: 'next', body: {} })
      );

      await expect(
         service.refresh({ cookies: { b3_session: 'session-1' } }, response)
      ).resolves.toBe(true);
      expect(cookies.setAccess).toHaveBeenCalledWith(response, 'next');
   });

   it('does nothing without a session', async () => {
      const profile = jest.fn();
      const { service } = setup(profile);

      await expect(service.refresh({ cookies: {} }, response)).resolves.toBe(
         false
      );
      expect(profile).not.toHaveBeenCalled();
   });

   it('never fails the request that triggered it', async () => {
      const { service, cookies, logger } = setup(
         jest.fn().mockRejectedValue(new Error('keycloak_unavailable'))
      );

      await expect(
         service.refresh({ cookies: { b3_session: 'session-1' } }, response)
      ).resolves.toBe(false);
      expect(cookies.setAccess).not.toHaveBeenCalled();
      expect(logger.warn).toHaveBeenCalled();
   });
});
