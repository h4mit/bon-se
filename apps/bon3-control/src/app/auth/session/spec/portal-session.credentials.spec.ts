import { UnauthorizedException } from '@nestjs/common';
import type { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import type { AccessTokenService } from '../../access/service/access-token.service';
import type { KeycloakAuthClient } from '../../integration/keycloak/client/keycloak-auth.client';
import type { PortalSessionRepository } from '../repository/portal-session.repository';
import { PortalSessionService } from '../service/portal-session.service';

describe('PortalSessionService credential verification', () => {
   const keycloak = { checkCredentials: jest.fn(), logout: jest.fn() };
   const sessions = {
      portalName: jest.fn(),
      refreshToken: jest.fn(),
      revoke: jest.fn(),
      keycloakAccessToken: jest.fn()
   };

   function service(): PortalSessionService {
      return new PortalSessionService(
         keycloak as unknown as KeycloakAuthClient,
         sessions as unknown as PortalSessionRepository,
         {} as AccessTokenService,
         {} as PortalCatalogService
      );
   }

   beforeEach(() => {
      jest.resetAllMocks();
      sessions.portalName.mockResolvedValue('bon3');
      sessions.keycloakAccessToken.mockResolvedValue('keycloak-access');
      keycloak.checkCredentials.mockResolvedValue(undefined);
   });

   it('checks credentials only in the portal that owns the session', async () => {
      const input = {
         username: 'portal-user',
         password: 'StrongPass123!'
      };

      await expect(
         service().checkCredentials('session-1', 'bon3', input)
      ).resolves.toBeUndefined();
      expect(keycloak.checkCredentials).toHaveBeenCalledWith(
         'keycloak-access',
         input
      );
   });

   it('rejects a session that belongs to another portal', async () => {
      sessions.portalName.mockResolvedValue('another-portal');

      await expect(
         service().checkCredentials('session-1', 'bon3', {
            username: 'portal-user',
            password: 'StrongPass123!'
         })
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(sessions.keycloakAccessToken).not.toHaveBeenCalled();
      expect(keycloak.checkCredentials).not.toHaveBeenCalled();
   });

   it('calls Keycloak logout only after the matching portal session has been revoked', async () => {
      sessions.refreshToken.mockResolvedValue('provider-refresh');
      sessions.revoke.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      await expect(
         service().logoutFromPortal('s', 'access', 'other')
      ).rejects.toThrow('invalid_session');
      expect(keycloak.logout).not.toHaveBeenCalled();
      await service().logoutFromPortal('s', 'access', 'retail');
      expect(sessions.revoke).toHaveBeenCalledWith('s', 'access', 'retail');
      expect(keycloak.logout).toHaveBeenCalledWith('provider-refresh');
   });
});
