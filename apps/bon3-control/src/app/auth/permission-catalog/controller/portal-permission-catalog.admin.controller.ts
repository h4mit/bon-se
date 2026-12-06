import { Controller, Get, Param } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { PortalPermissionCatalog } from '@bon3/control-contracts';
import { Permissions } from '../../access/decorator/permissions.decorator';
import { PortalPermissionCatalogService } from '../service/portal-permission-catalog.service';

@ApiTags('Admin / Portal permissions')
@ApiCookieAuth('b3_access')
@Controller('admin/portal-catalog/:portalName/permissions')
export class PortalPermissionCatalogAdminController {
   constructor(private readonly catalog: PortalPermissionCatalogService) {}

   @Permissions('pages.read')
   @Get()
   @ApiOperation({
      summary:
         'Page and widget permissions of the portal Keycloak project, as type:resource:scope keys'
   })
   list(
      @Param('portalName') portalName: string
   ): Promise<PortalPermissionCatalog> {
      return this.catalog.catalog(portalName);
   }
}
