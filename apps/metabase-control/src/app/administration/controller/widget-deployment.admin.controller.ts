import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../auth/access/decorator/permissions.decorator';
import {
   WidgetVersionDto,
   WidgetBindingDto
} from '../dto/widget-deployment.dto';
import { WidgetBindingRepository } from '../../portal/widget-releases/repository/widget-binding.repository';
import { WidgetVersionRepository } from '../../widgets/repository/widget-version.repository';

@ApiTags('Admin / Widget deployment')
@ApiCookieAuth('mb_access')
@Controller('admin')
export class WidgetDeploymentAdminController {
   constructor(
      private readonly widgetVersions: WidgetVersionRepository,
      private readonly bindings: WidgetBindingRepository
   ) {}

   @Permissions('admin.manage')
   @Post('widget-version')
   async setWidgetVersion(@Body() dto: WidgetVersionDto): Promise<unknown> {
      await this.widgetVersions.set(dto.widgetId, dto.version);
      return { ok: true };
   }

   @Permissions('admin.manage')
   @Get('widget-version')
   async listWidgetVersions(): Promise<unknown> {
      return this.widgetVersions.list();
   }

   @Permissions('admin.manage')
   @Post('widget-binding')
   async upsertWidgetBinding(@Body() dto: WidgetBindingDto): Promise<unknown> {
      await this.bindings.upsert({
         portalName: dto.portalName,
         widgetId: dto.widgetId,
         serviceId: dto.serviceId,
         methods: dto.methods ?? [],
         queryParams: dto.queryParams ?? [],
         intentActions: dto.intentActions ?? []
      });
      return { ok: true };
   }

   @Permissions('admin.manage')
   @Get('widget-binding/:portalName')
   async listWidgetBindings(
      @Param('portalName') portalName: string
   ): Promise<unknown> {
      return this.bindings.listByPortal(portalName);
   }
}
