import type { AuthenticatedRequest } from '../types/portal-page.controller.types';
import {
   Controller,
   Delete,
   ForbiddenException,
   Get,
   Param,
   Query,
   Req
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';

import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { Public } from '../../../auth/access/decorator/public.decorator';
import { ErrorLogRepository } from '../../../observability/repository/error-log.repository';
import { RenderCacheRepository } from '../../../service-registry/repository/render-cache.repository';
import { viewerClaims } from '../../common/helper/viewer-claims';
import { PagePreviewTokenService } from '../service/page-preview-token.service';
import { PortalLayoutRepository } from '../repository/portal-layout.repository';

@ApiTags('Portal / Pages and menus')
@ApiCookieAuth('b3_access')
@Controller(':lang/:portalName')
export class PortalPageController {
   constructor(
      private readonly layouts: PortalLayoutRepository,
      private readonly errors: ErrorLogRepository,
      private readonly renderCache: RenderCacheRepository,
      private readonly previewTokens: PagePreviewTokenService
   ) {}

   @Public()
   @Get('pages/:pageName/rendered')
   async rendered(
      @Param('lang') lang: 'fa' | 'en',
      @Param('portalName') portalName: string,
      @Param('pageName') pageName: string,
      @Query('preview') previewQuery: string,
      @Req() req: AuthenticatedRequest,
      @Query('previewToken') previewToken?: string
   ): Promise<unknown> {
      const claims = viewerClaims(req.user);
      const preview = previewQuery === 'true';
      if (
         preview &&
         !this.previewTokens.canRenderDraft(
            claims,
            previewToken,
            portalName,
            pageName
         )
      ) {
         throw new ForbiddenException('preview_forbidden');
      }
      const resolution = await this.layouts.resolveRendered(
         portalName,
         pageName,
         lang,
         claims,
         preview
      );
      if (resolution.accessError) {
         throw new ForbiddenException(resolution.accessError);
      }
      if (!resolution.page) {
         await this.errors.log('page_not_found', `${portalName}:${pageName}`);
      }
      return resolution.page;
   }

   @Public()
   @Get('menus')
   async menus(
      @Param('lang') lang: 'fa' | 'en',
      @Param('portalName') portalName: string,
      @Req() req: AuthenticatedRequest
   ): Promise<unknown> {
      return this.layouts.menuItems(portalName, lang, viewerClaims(req.user));
   }

   @Permissions('admin.manage')
   @Delete('cache/:key')
   async clearCache(@Param('key') key: string): Promise<unknown> {
      await this.renderCache.clear(key);
      return { ok: true };
   }
}
