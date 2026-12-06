import { Injectable } from '@nestjs/common';
import type { PortalPermissionCatalog } from '@metabase-workspace/control/contracts';
import { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import { MetapodAuthClient } from '../../integration/metapod/client/metapod-auth.client';

/**
 * The page/widget permissions an admin may require in a portal: the Metapod
 * catalog of the portal's project (its `portalName`).
 */
@Injectable()
export class PortalPermissionCatalogService {
   constructor(
      private readonly portals: PortalCatalogService,
      private readonly metapod: MetapodAuthClient
   ) {}

   async catalog(portalName: string): Promise<PortalPermissionCatalog> {
      const portal = await this.portals.get(portalName);
      return this.metapod.permissionCatalog(portal.portalName);
   }
}
