import {
   BadRequestException,
   Body,
   Controller,
   Delete,
   Get,
   Param,
   Post,
   Put,
   UploadedFile,
   UseInterceptors,
   NotFoundException
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
   ApiBody,
   ApiConflictResponse,
   ApiConsumes,
   ApiCookieAuth,
   ApiOperation,
   ApiTags
} from '@nestjs/swagger';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import type { PortalBranding } from '@metabase-workspace/control/contracts';
import { PortalCatalogService } from '../service/portal-catalog.service';
import { ObjectStorageService } from '../../../shared/object-storage/service/object-storage.service';
import type { StoredUploadFile } from '../../../shared/object-storage/types/object-storage.service.types';
import { PortalEntity } from '../../schema/portal.schema';
import { PortalBrandingDto, PortalCatalogDto } from '../dto/portal-catalog.dto';
import {
   PortalThemeConfigError,
   resolvePortalThemes,
   validatePortalThemes
} from '../policy/portal-theme.policy';

@ApiTags('Admin / Portal catalog')
@ApiCookieAuth('mb_access')
@Controller('admin/portal-catalog')
export class PortalCatalogAdminController {
   constructor(
      private readonly portals: PortalCatalogService,
      private readonly storage: ObjectStorageService
   ) {}

   @Permissions('pages.read')
   @Get()
   list(): unknown {
      return this.portals.list();
   }

   @Permissions('pages.read')
   @Get(':portalName')
   get(@Param('portalName') portalName: string): unknown {
      return this.portals.get(portalName);
   }

   @Permissions('admin.manage')
   @Delete(':portalName')
   @ApiOperation({ summary: 'Delete a portal with no dependent records' })
   @ApiConflictResponse({
      description: 'The portal still owns pages, routes or other records'
   })
   async delete(@Param('portalName') portalName: string): Promise<void> {
      await this.portals.delete(portalName);
   }

   @Permissions('admin.manage')
   @Put(':portalName')
   async upsert(
      @Param('portalName') portalName: string,
      @Body() dto: PortalCatalogDto
   ): Promise<unknown> {
      return this.portals.upsert({
         ...dto,
         portalName,
         branding: this.branding(dto.branding)
      });
   }

   @Permissions('admin.manage')
   @Post(':portalName/logo')
   @ApiConsumes('multipart/form-data')
   @ApiBody({
      schema: {
         type: 'object',
         required: ['logo'],
         properties: {
            logo: {
               type: 'string',
               format: 'binary',
               description: 'SVG, PNG or WebP image (maximum 2 MiB)'
            }
         }
      }
   })
   @UseInterceptors(
      FileInterceptor('logo', {
         limits: { fileSize: 2 * 1024 * 1024 }
      })
   )
   async uploadLogo(
      @Param('portalName') portalName: string,
      @UploadedFile() file?: StoredUploadFile
   ): Promise<unknown> {
      if (!file) throw new BadRequestException('invalid_logo_file');

      let portal: PortalEntity | null = null;
      try {
         portal = await this.portals.get(portalName);
      } catch (err) {
         if (err instanceof NotFoundException) {
            // Portal doesn't exist yet, proceed with upload only
         } else {
            throw err;
         }
      }

      const uploaded = await this.storage.uploadLogo(portalName, file);

      if (portal) {
         const branding = (portal.branding ?? {}) as Partial<PortalBranding>;
         const themeConfig = resolvePortalThemes(branding);
         await this.portals.upsert({
            portalName: portal.portalName,
            displayName: portal.displayName,
            portalType: portal.portalType,
            status: portal.status,
            supportedLanguages: portal.supportedLanguages,
            channels: portal.channels ?? [],
            domains: portal.domains ?? [],
            branding: this.branding({
               displayName: branding.displayName ?? portal.displayName,
               shortName: branding.shortName ?? portal.displayName,
               slogan: branding.slogan ?? '',
               seoTitle: branding.seoTitle ?? '',
               seoDescription: branding.seoDescription ?? '',
               keywords: branding.keywords ?? [],
               shareImage: branding.shareImage ?? '',
               indexable: branding.indexable ?? true,
               defaultTheme: themeConfig.defaultTheme,
               themes: themeConfig.themes,
               assetKeys: { ...(branding.assetKeys ?? {}), logo: uploaded.key },
               logoUrls: {
                  ...(branding.logoUrls ?? {}),
                  sidebar: uploaded.url
               },
               themeTokens: branding.themeTokens ?? {},
               featureFlags: branding.featureFlags ?? {}
            })
         });
      }
      return uploaded;
   }

   @Permissions('admin.manage')
   @Post(':portalName/favicon')
   @ApiConsumes('multipart/form-data')
   @ApiBody({
      schema: {
         type: 'object',
         required: ['favicon'],
         properties: {
            favicon: {
               type: 'string',
               format: 'binary',
               description: 'ICO, SVG, PNG or WebP favicon (maximum 2 MiB)'
            }
         }
      }
   })
   @UseInterceptors(
      FileInterceptor('favicon', {
         limits: { fileSize: 2 * 1024 * 1024 }
      })
   )
   async uploadFavicon(
      @Param('portalName') portalName: string,
      @UploadedFile() file?: StoredUploadFile
   ): Promise<unknown> {
      if (!file) throw new BadRequestException('invalid_favicon_file');
      const uploaded = await this.storage.uploadFavicon(portalName, file);
      if (await this.portals.exists(portalName)) {
         await this.portals.setFavicon(portalName, uploaded.key);
      }
      return uploaded;
   }

   private branding(dto: PortalBrandingDto): PortalBranding {
      try {
         validatePortalThemes(dto.defaultTheme, dto.themes);
      } catch (error) {
         if (error instanceof PortalThemeConfigError) {
            throw new BadRequestException(error.message);
         }
         throw error;
      }
      return {
         displayName: dto.displayName,
         shortName: dto.shortName,
         slogan: dto.slogan ?? '',
         seoTitle: dto.seoTitle?.trim() ?? '',
         seoDescription: dto.seoDescription?.trim() ?? '',
         keywords: (dto.keywords ?? [])
            .map(keyword => keyword.trim())
            .filter(Boolean),
         shareImage: dto.shareImage?.trim() ?? '',
         favicon: dto.favicon?.trim() ?? '',
         indexable: dto.indexable ?? true,
         defaultTheme: dto.defaultTheme,
         themes: dto.themes,
         supportedThemes: dto.themes.map(theme => theme.name),
         assetKeys: dto.assetKeys ?? {},
         logoUrls: dto.logoUrls ?? {},
         themeTokens:
            dto.themes.find(theme => theme.name === dto.defaultTheme)?.tokens ??
            {},
         featureFlags: dto.featureFlags ?? {}
      };
   }
}
