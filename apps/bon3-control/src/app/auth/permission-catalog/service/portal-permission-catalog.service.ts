import { Injectable } from '@nestjs/common';
import type { PortalPermissionCatalog } from '@bon3/control-contracts';
import { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import { KeycloakAuthClient } from '../../integration/keycloak/client/keycloak-auth.client';

/**
 * The page/widget permissions an admin may require in a portal: the Keycloak
 * catalog of the portal's project (its `portalName`).
 */
@Injectable()
export class PortalPermissionCatalogService {
   constructor(
      private readonly portals: PortalCatalogService,
      private readonly keycloak: KeycloakAuthClient
   ) {}

   async catalog(portalName: string): Promise<PortalPermissionCatalog> {
      const portal = await this.portals.get(portalName);
      return this.keycloak.permissionCatalog(portal.portalName);
   }
}
