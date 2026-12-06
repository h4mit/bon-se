import { UnauthorizedException } from '@nestjs/common';
import type { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import type { AccessTokenService } from '../../access/service/access-token.service';
import type { MetapodAuthClient } from '../../integration/metapod/client/metapod-auth.client';
import type { PortalSessionRepository } from '../repository/portal-session.repository';
import { PortalSessionService } from '../service/portal-session.service';

describe('PortalSessionService credential verification', () => {
   const metapod = { checkCredentials: jest.fn() };
   const sessions = {
      portalName: jest.fn(),
      metapodAccessToken: jest.fn()
   };

   function service(): PortalSessionService {
      return new PortalSessionService(
         metapod as unknown as MetapodAuthClient,
         sessions as unknown as PortalSessionRepository,
         {} as AccessTokenService,
         {} as PortalCatalogService
      );
   }

   beforeEach(() => {
      jest.resetAllMocks();
      sessions.portalName.mockResolvedValue('metabank');
      sessions.metapodAccessToken.mockResolvedValue('metapod-access');
      metapod.checkCredentials.mockResolvedValue(undefined);
   });

   it('checks credentials only in the portal that owns the session', async () => {
      const input = {
         username: 'portal-user',
         password: 'StrongPass123!'
      };

      await expect(
         service().checkCredentials('session-1', 'metabank', input)
      ).resolves.toBeUndefined();
      expect(metapod.checkCredentials).toHaveBeenCalledWith(
         'metapod-access',
         input
      );
   });

   it('rejects a session that belongs to another portal', async () => {
      sessions.portalName.mockResolvedValue('another-portal');

      await expect(
         service().checkCredentials('session-1', 'metabank', {
            username: 'portal-user',
            password: 'StrongPass123!'
         })
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(sessions.metapodAccessToken).not.toHaveBeenCalled();
      expect(metapod.checkCredentials).not.toHaveBeenCalled();
   });
});
