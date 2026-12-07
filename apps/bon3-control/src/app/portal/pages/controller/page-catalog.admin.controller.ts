import { Body, Controller, Delete, Param, Patch, Query } from '@nestjs/common';
import { ApiConflictResponse, ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { PageDraftRevisionDto } from '../dto/page-draft-revision.dto';
import { PageActiveDto, PageVisibilityDto } from '../dto/page.dto';
import { PortalLayoutService } from '../service/portal-layout.service';

@ApiTags('Admin / Page layouts')
@ApiCookieAuth('b3_access')
@Controller('admin/page-layout')
export class PageCatalogAdminController {
   constructor(private readonly layoutService: PortalLayoutService) {}

   @Permissions('pages.write')
   @Delete('portal/:portalName/pages/:pageName')
   @ApiConflictResponse({
      description: 'page_changed: reload the page catalog before retrying.'
   })
   async delete(
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Query() query: PageDraftRevisionDto
   ): Promise<unknown> {
      return this.layoutService.deletePage(
         portalName,
         pageName,
         query.draftRevision
      );
   }

   @Permissions('pages.write')
   @Patch('portal/:portalName/pages/:pageName/visibility')
   @ApiConflictResponse({
      description: 'page_changed: reload the page catalog before retrying.'
   })
   async setVisibility(
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Body() dto: PageVisibilityDto
   ): Promise<unknown> {
      return this.layoutService.setMenuVisibility(
         portalName,
         pageName,
         dto.showInMenu,
         dto.draftRevision
      );
   }

   @Permissions('pages.write')
   @Patch('portal/:portalName/pages/:pageName/active')
   @ApiConflictResponse({
      description: 'page_changed: reload the page catalog before retrying.'
   })
   async setActive(
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Body() dto: PageActiveDto
   ): Promise<unknown> {
      return this.layoutService.setActive(
         portalName,
         pageName,
         dto.isActive,
         dto.draftRevision
      );
   }
}
