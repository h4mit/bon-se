import {
   Body,
   Controller,
   Delete,
   Get,
   Param,
   Patch,
   Post,
   UploadedFile,
   UseInterceptors
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import type { StoredUploadFile } from '../../../shared/object-storage/types/object-storage.service.types';
import { WIDGET_RELEASE_MAX_UPLOAD_BYTES } from '../../../widgets/policy/authentication-widget-release.policy';
import { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';
import {
   ChannelDto,
   StatusDto,
   UploadDto,
   WidgetReleaseDto
} from '../dto/widget-release.dto';
import { WidgetReleaseService } from '../service/widget-release.service';
import type { UploadedWidgetArtifact } from '../types/widget-release.service.types';

@ApiTags('Admin / Widget releases')
@ApiCookieAuth('mb_access')
@Controller('admin/widget-release')
export class WidgetReleaseAdminController {
   constructor(
      private readonly releases: WidgetReleaseRepository,
      private readonly lifecycle: WidgetReleaseService
   ) {}

   @Permissions('pages.read')
   @Get()
   list(): unknown {
      return this.releases.list();
   }

   @Permissions('pages.read')
   @Get(':widgetId')
   listByWidget(@Param('widgetId') widgetId: string): unknown {
      return this.releases.list(widgetId);
   }

   @Permissions('widgets.write')
   @Post()
   async upsert(@Body() dto: WidgetReleaseDto): Promise<{ ok: boolean }> {
      await this.lifecycle.save(dto);
      return { ok: true };
   }

   @Permissions('widgets.write')
   @Post('upload')
   @ApiConsumes('multipart/form-data')
   @ApiBody({
      schema: {
         type: 'object',
         required: ['widgetId', 'version', 'artifact'],
         properties: {
            widgetId: { type: 'string', example: 'card-service-0.1.0' },
            version: { type: 'string', example: '0.1.0' },
            kind: {
               type: 'string',
               enum: ['content', 'authentication'],
               example: 'content'
            },
            artifact: {
               type: 'string',
               format: 'binary',
               description: 'JavaScript or metadata artifact, maximum 20 MiB'
            }
         }
      }
   })
   @UseInterceptors(
      FileInterceptor('artifact', {
         limits: { fileSize: WIDGET_RELEASE_MAX_UPLOAD_BYTES }
      })
   )
   upload(
      @Body() dto: UploadDto,
      @UploadedFile() artifact?: StoredUploadFile
   ): Promise<UploadedWidgetArtifact> {
      return this.lifecycle.uploadArtifact(dto, artifact);
   }

   @Permissions('widgets.write')
   @Patch(':widgetId/:version/channel')
   async setChannel(
      @Param('widgetId') widgetId: string,
      @Param('version') version: string,
      @Body() dto: ChannelDto
   ): Promise<{ ok: boolean }> {
      await this.lifecycle.setChannel(widgetId, version, dto.channel);
      return { ok: true };
   }

   @Permissions('widgets.write')
   @Patch(':widgetId/:version/status')
   async setStatus(
      @Param('widgetId') widgetId: string,
      @Param('version') version: string,
      @Body() dto: StatusDto
   ): Promise<{ ok: boolean }> {
      await this.lifecycle.setStatus(widgetId, version, dto.status);
      return { ok: true };
   }

   @Permissions('widgets.write')
   @Delete(':widgetId/:version')
   async deleteRelease(
      @Param('widgetId') widgetId: string,
      @Param('version') version: string
   ): Promise<{ ok: boolean }> {
      await this.lifecycle.delete(widgetId, version);
      return { ok: true };
   }
}
