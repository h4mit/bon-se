import { Controller, Get, Param } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { PortalPermissionCatalog } from '@metabase-workspace/control/contracts';
import { Permissions } from '../../access/decorator/permissions.decorator';
import { PortalPermissionCatalogService } from '../service/portal-permission-catalog.service';

@ApiTags('Admin / Portal permissions')
@ApiCookieAuth('mb_access')
@Controller('admin/portal-catalog/:portalName/permissions')
export class PortalPermissionCatalogAdminController {
   constructor(private readonly catalog: PortalPermissionCatalogService) {}

   @Permissions('pages.read')
   @Get()
   @ApiOperation({
      summary:
         'Page and widget permissions of the portal Metapod project, as type:resource:scope keys'
   })
   list(
      @Param('portalName') portalName: string
   ): Promise<PortalPermissionCatalog> {
      return this.catalog.catalog(portalName);
   }
}
