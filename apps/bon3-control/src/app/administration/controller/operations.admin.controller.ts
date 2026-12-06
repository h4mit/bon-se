import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../auth/access/decorator/permissions.decorator';
import { ComponentVersionRepository } from '../../observability/repository/component-version.repository';
import { ErrorLogRepository } from '../../observability/repository/error-log.repository';
import { PortalActivityRepository } from '../../portal/activity/repository/portal-activity.repository';
import { ErrorDto, VersionDto } from '../dto/operations.dto';
import { RenderCacheRepository } from '../../service-registry/repository/render-cache.repository';

@ApiTags('Admin / Operations')
@ApiCookieAuth('b3_access')
@Controller('admin')
export class OperationsAdminController {
   constructor(
      private readonly versions: ComponentVersionRepository,
      private readonly renderCache: RenderCacheRepository,
      private readonly activity: PortalActivityRepository,
      private readonly errors: ErrorLogRepository
   ) {}

   @Permissions('admin.manage')
   @Post('version')
   async setVersion(@Body() dto: VersionDto): Promise<unknown> {
      await this.versions.set(dto.name, dto.version);
      return { ok: true };
   }

   @Permissions('admin.manage')
   @Get('version')
   async listVersions(): Promise<unknown> {
      return this.versions.list();
   }

   @Permissions('admin.manage')
   @Get('cache')
   async cache(): Promise<unknown> {
      return this.renderCache.list();
   }

   @Permissions('admin.manage')
   @Get('analytics/:portal')
   async analytics(@Param('portal') portal: string): Promise<unknown> {
      return this.activity.recent(portal);
   }

   @Permissions('admin.manage')
   @Post('error')
   async logError(@Body() dto: ErrorDto): Promise<unknown> {
      await this.errors.log(dto.code, dto.message);
      return { ok: true };
   }

   @Permissions('admin.manage')
   @Get('error')
   async listErrors(): Promise<unknown> {
      return this.errors.recent();
   }
}
