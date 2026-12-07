import { ControlActor } from '../../../shared/administrative-operation/decorator/control-actor.decorator';
import type { AdministrativeActor } from '../../../shared/administrative-operation/types/administrative-operation.types';
import { Body, Controller, Delete, Param, Patch, Query } from '@nestjs/common';
import { ApiConflictResponse, ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { PageDraftRevisionDto } from '../dto/page-draft-revision.dto';
import { PageActiveDto, PageVisibilityDto } from '../dto/page.dto';
import { PageCatalogService } from '../service/page-catalog.service';

@ApiTags('Admin / Page layouts')
@ApiCookieAuth('b3_access')
@Controller('admin/page-layout')
export class PageCatalogAdminController {
   constructor(private readonly catalog: PageCatalogService) {}

   @Permissions('pages.write')
   @Delete('portal/:portalName/pages/:pageName')
   @ApiConflictResponse({
      description: 'page_changed: reload the page catalog before retrying.'
   })
   async delete(
      @ControlActor() actor: AdministrativeActor,
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Query() query: PageDraftRevisionDto
   ): Promise<unknown> {
      return this.catalog.deletePage(
         actor,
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
      @ControlActor() actor: AdministrativeActor,
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Body() dto: PageVisibilityDto
   ): Promise<unknown> {
      return this.catalog.setField(
         actor,
         portalName,
         pageName,
         'setMenuVisibility',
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
      @ControlActor() actor: AdministrativeActor,
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Body() dto: PageActiveDto
   ): Promise<unknown> {
      return this.catalog.setField(
         actor,
         portalName,
         pageName,
         'setActive',
         dto.isActive,
         dto.draftRevision
      );
   }
}
