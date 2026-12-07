import { ControlActor } from '../../../shared/administrative-operation/decorator/control-actor.decorator';
import type { AdministrativeActor } from '../../../shared/administrative-operation/types/administrative-operation.types';
import {
   BadRequestException,
   Body,
   Controller,
   Get,
   Param,
   Post,
   Put
} from '@nestjs/common';
import {
   ApiConflictResponse,
   ApiCookieAuth,
   ApiOperation,
   ApiTags
} from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { AssignWidgetDto } from '../dto/page.dto';
import { PageDraftRevisionDto } from '../dto/page-draft-revision.dto';
import { SavePageLayoutDto } from '../dto/save-page-layout.dto';
import { PortalLayoutService } from '../service/portal-layout.service';
import { toPortalLayoutSchema } from '../mapper/portal-layout.mapper';

@ApiTags('Admin / Page layouts')
@ApiCookieAuth('b3_access')
@Controller('admin/page-layout')
export class PageDraftAdminController {
   constructor(private readonly layoutService: PortalLayoutService) {}

   @Permissions('pages.read')
   @Get('portal/:portalName/pages')
   @ApiOperation({ operationId: 'PortalLayoutAdminController_list' })
   list(@Param('portalName') portalName: string): unknown {
      return this.layoutService.listPages(portalName);
   }

   @Permissions('pages.read')
   @Get(':portalName/:pageName')
   @ApiOperation({ operationId: 'PortalLayoutAdminController_get' })
   get(
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string
   ): unknown {
      return this.layoutService.getLayout(portalName, pageName);
   }

   @Permissions('pages.write')
   @Put(':portalName/:pageName')
   @ApiConflictResponse({
      description:
         'page_changed: the draft was edited, created, or deleted after it was loaded.'
   })
   @ApiOperation({ operationId: 'PortalLayoutAdminController_save' })
   async save(
      @ControlActor() actor: AdministrativeActor,
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Body() dto: SavePageLayoutDto
   ): Promise<unknown> {
      const hasEmptySection = dto.sections?.some(section => {
         if (section.type !== 'widgets') return false;
         const items = section.items ?? [];
         const hasWidget = items.some(
            item => item.type === 'slot' && !!item.widgetId
         );
         const hasCategory = items.some(
            item => item.type === 'category' && !!item.categoryKey
         );
         return !hasWidget && !hasCategory;
      });

      if (hasEmptySection) {
         throw new BadRequestException('empty_layout_section');
      }

      return this.layoutService.save(
         actor,
         portalName,
         pageName,
         toPortalLayoutSchema(dto),
         dto,
         dto.draftRevision
      );
   }

   @Permissions('widgets.write')
   @Post(':portalName/:pageName/assign-widget')
   @ApiConflictResponse({
      description: 'page_changed: reload the draft before retrying.'
   })
   @ApiOperation({ operationId: 'PortalLayoutAdminController_assign' })
   assign(
      @ControlActor() actor: AdministrativeActor,
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Body() dto: AssignWidgetDto
   ): unknown {
      return this.layoutService.assignWidget(
         actor,
         portalName,
         pageName,
         dto.sectionId,
         dto.slotId,
         dto.widgetId,
         dto.draftRevision
      );
   }

   @Permissions('pages.write')
   @Post(':portalName/:pageName/publish')
   @ApiConflictResponse({
      description:
         'page_changed: the draft or published version changed concurrently; reload before retrying.'
   })
   @ApiOperation({ operationId: 'PortalLayoutAdminController_publish' })
   async publish(
      @ControlActor() actor: AdministrativeActor,
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Body() dto: PageDraftRevisionDto
   ): Promise<unknown> {
      return this.layoutService.publish(
         actor,
         portalName,
         pageName,
         dto.draftRevision
      );
   }
}
