import {
   Controller,
   Param,
   Post,
   UseInterceptors,
   UploadedFile,
   BadRequestException,
   NotFoundException
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
   ApiBody,
   ApiConsumes,
   ApiCookieAuth,
   ApiTags,
   ApiOperation,
   ApiCreatedResponse,
   ApiBadRequestResponse,
   ApiForbiddenResponse
} from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { isValidImageAsset } from '../../../shared/object-storage/helper/image-asset.validation';
import { ObjectStorageService } from '../../../shared/object-storage/service/object-storage.service';
import type { StoredUploadFile } from '../../../shared/object-storage/types/object-storage.service.types';
import { PortalLayoutService } from '../service/portal-layout.service';
import { PagePreviewTokenService } from '../service/page-preview-token.service';
import { validatePageIconFile } from '../helper/page-icon-file.validation';

@ApiTags('Admin / Page layouts')
@ApiCookieAuth('b3_access')
@Controller('admin/page-layout')
export class PortalLayoutAdminController {
   constructor(
      private readonly layoutService: PortalLayoutService,
      private readonly storage: ObjectStorageService,
      private readonly previewTokens: PagePreviewTokenService
   ) {}

   @Permissions('pages.read')
   @Post('portal/:portalName/pages/:pageName/preview-token')
   async previewToken(
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string
   ): Promise<{ token: string; expiresAt: string }> {
      const pages = await this.layoutService.pageIdentifiers(
         portalName,
         pageName
      );
      if (!pages) throw new NotFoundException('page_not_found');
      return this.previewTokens.issue(portalName, pages);
   }

   @Permissions('pages.write')
   @Post(':portalName/:pageName/icon')
   @ApiOperation({
      summary: 'Upload a page/menu icon',
      description:
         'Uploads a static image or .lottie file through the private object store. Uploading only returns an asset key; save the page with icon and iconType to select it.'
   })
   @ApiConsumes('multipart/form-data')
   @ApiBody({
      description: 'Use form field icon. The file must be at most 2 MiB.',
      schema: {
         type: 'object',
         required: ['icon'],
         properties: {
            icon: {
               type: 'string',
               format: 'binary',
               description:
                  'Static SVG, PNG, WebP, JPEG or ICO; or a .lottie file. Maximum 2 MiB.'
            }
         }
      }
   })
   @ApiCreatedResponse({
      description: 'Returns the stable Bon3 asset key and read URL.',
      schema: {
         example: {
            success: true,
            statusCode: 201,
            message: {
               fa: 'عملیات با موفقیت انجام شد.',
               en: 'Operation completed successfully.'
            },
            data: {
               key: '019a02f4-c088-7e37-8ed4-961afe33862c',
               url: '/api/assets/019a02f4-c088-7e37-8ed4-961afe33862c'
            },
            meta: {
               timestamp: '2026-01-01T00:00:00.000Z',
               path: '/api/admin/page-layout/demo/home/icon',
               method: 'POST'
            }
         }
      }
   })
   @ApiBadRequestResponse({
      description:
         'invalid_icon_file: missing file, unsupported image, or invalid/oversized DotLottie archive.'
   })
   @ApiForbiddenResponse({ description: 'Requires pages.write.' })
   @UseInterceptors(
      FileInterceptor('icon', {
         limits: { fileSize: 2 * 1024 * 1024 }
      })
   )
   async uploadIcon(
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @UploadedFile() file?: StoredUploadFile
   ): Promise<unknown> {
      const validatedFile = file ? validatePageIconFile(file) : undefined;
      if (!validatedFile) {
         throw new BadRequestException('invalid_icon_file');
      }

      const purpose = `page-icons/${portalName}/${pageName}`;
      return this.storage.uploadFile(purpose, validatedFile);
   }

   @Permissions('pages.write')
   @Post(':portalName/:pageName/background')
   @UseInterceptors(
      FileInterceptor('background', {
         limits: { fileSize: 5 * 1024 * 1024 }
      })
   )
   async uploadBackground(
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @UploadedFile() file?: StoredUploadFile
   ): Promise<unknown> {
      const mimeType = file?.mimetype.trim().toLowerCase();
      if (
         !file ||
         !mimeType?.startsWith('image/') ||
         (mimeType === 'image/svg+xml' && !isValidImageAsset(file))
      ) {
         throw new BadRequestException('invalid_background_file');
      }

      return this.storage.uploadFile(
         `page-backgrounds/${portalName}/${pageName}`,
         file
      );
   }
}
