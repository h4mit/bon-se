import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import type { PortalSessionRepository } from '../../session/repository/portal-session.repository';
import { PortalUserThemeService } from '../service/portal-user-theme.service';

describe('PortalUserThemeService', () => {
   const owner = { userId: 'user-1', portalName: 'bon3-partner' };
   const preferences = { find: jest.fn(), save: jest.fn() };
   const sessions = { owner: jest.fn() };
   const portals = { get: jest.fn() };
   const service = new PortalUserThemeService(
      preferences,
      sessions as unknown as PortalSessionRepository,
      portals as unknown as PortalCatalogService
   );

   beforeEach(() => {
      jest.clearAllMocks();
      sessions.owner.mockResolvedValue(owner);
      portals.get.mockResolvedValue({
         branding: {
            defaultTheme: 'default',
            themes: [
               { name: 'default', tokens: {} },
               { name: 'sport', tokens: {} }
            ]
         }
      });
   });

   it('stores the portal default when no valid user preference exists', async () => {
      preferences.find.mockResolvedValue('removed-theme');

      await expect(service.current('session-1')).resolves.toEqual({
         portalName: 'bon3-partner',
         name: 'default'
      });
      expect(preferences.save).toHaveBeenCalledWith(owner, 'default');
   });

   it('stores a supported theme for the session owner and portal', async () => {
      await expect(service.select('session-1', 'sport')).resolves.toEqual({
         portalName: 'bon3-partner',
         name: 'sport'
      });
      expect(preferences.save).toHaveBeenCalledWith(owner, 'sport');
   });

   it('rejects a theme not supported by the session portal', async () => {
      await expect(service.select('session-1', 'art')).rejects.toEqual(
         new BadRequestException('unsupported_portal_theme')
      );
      expect(preferences.save).not.toHaveBeenCalled();
   });

   it('rejects a session without an active portal owner', async () => {
      sessions.owner.mockResolvedValue(null);

      await expect(service.current('session-1')).rejects.toEqual(
         new UnauthorizedException('invalid_session')
      );
   });
});
