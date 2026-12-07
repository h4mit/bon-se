import { ControlActor } from '../../../shared/administrative-operation/decorator/control-actor.decorator';
import type { AdministrativeActor } from '../../../shared/administrative-operation/types/administrative-operation.types';
import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { SupportedLocale } from '@bon3/control-contracts';
import { Permissions } from '../../../auth/access/decorator/permissions.decorator';
import { RouteMetaDto } from '../dto/route-meta.dto';
import { PortalLayoutRepository } from '../../pages/repository/portal-layout.repository';
import { PortalLayoutService } from '../../pages/service/portal-layout.service';
import { RouteMetaRepository } from '../repository/route-meta.repository';

@ApiTags('Portal / Routes')
@ApiCookieAuth('b3_access')
@Controller(':lang/:portalName/router')
export class PortalRouterController {
   constructor(
      private readonly layouts: PortalLayoutRepository,
      private readonly layoutService: PortalLayoutService,
      private readonly routeMeta: RouteMetaRepository
   ) {}

   @Permissions('pages.read')
   @Get()
   async routes(@Param('portalName') portalName: string): Promise<unknown> {
      return this.layouts.routes(portalName);
   }

   @Permissions('pages.read')
   @Get('meta')
   async meta(
      @Param('portalName') portalName: string,
      @Param('lang') lang: SupportedLocale
   ): Promise<unknown> {
      return this.routeMeta.list(portalName, lang);
   }

   @Permissions('pages.write')
   @Put(':pageName/meta')
   async upsertMeta(
      @ControlActor() actor: AdministrativeActor,
      @Param('portalName') portalName: string,
      @Param('lang') lang: SupportedLocale,
      @Param('pageName') pageName: string,
      @Body() dto: RouteMetaDto
   ): Promise<unknown> {
      const path = `/${lang}/${portalName}/${pageName}${dto.pathSuffix ? `/${dto.pathSuffix}` : ''}`;
      await this.layoutService.upsertRouteMeta(
         actor,
         portalName,
         lang,
         pageName,
         path,
         dto.metaJson ?? {}
      );
      return { ok: true, path };
   }
}
