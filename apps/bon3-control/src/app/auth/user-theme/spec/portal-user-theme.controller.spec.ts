import { UnauthorizedException } from '@nestjs/common';
import type { PortalUserThemeService } from '../service/portal-user-theme.service';
import { PortalUserThemeController } from '../controller/portal-user-theme.controller';

describe('PortalUserThemeController', () => {
   const themes = { current: jest.fn(), select: jest.fn() };
   const controller = new PortalUserThemeController(
      themes as unknown as PortalUserThemeService
   );

   beforeEach(() => jest.clearAllMocks());

   it('uses only the authenticated portal session', async () => {
      themes.select.mockResolvedValue({
         portalName: 'bon3-partner',
         name: 'sport'
      });

      await controller.select(
         {
            user: { authSource: 'portal' },
            cookies: { b3_session: 'session-1' }
         } as never,
         { name: 'sport' }
      );

      expect(themes.select).toHaveBeenCalledWith('session-1', 'sport');
   });

   it('rejects a control identity even when a session cookie is present', () => {
      expect(() =>
         controller.current({
            user: { authSource: 'control' },
            cookies: { b3_session: 'session-1' }
         } as never)
      ).toThrow(new UnauthorizedException('missing_portal_session'));
      expect(themes.current).not.toHaveBeenCalled();
   });
});
