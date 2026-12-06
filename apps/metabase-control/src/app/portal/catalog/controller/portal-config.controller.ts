import { Controller, Get, Param, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
   PortalDomainContext,
   PortalRouteContext
} from '@metabase-workspace/control/contracts';
import type { Request } from 'express';
import { Public } from '../../../auth/access/decorator/public.decorator';
import {
   PortalContext,
   ResolvePortalFromDomain
} from '../../common/helper/portal-context';
import type { PortalContextValue } from '../../common/types/portal-context.types';
import { PortalAccessService } from '../service/portal-access.service';
import { PortalRuntimeConfigService } from '../service/portal-runtime-config.service';

@ApiTags('Portal / Runtime configuration')
@Controller(':lang/:portalName')
export class PortalConfigController {
   constructor(private readonly runtime: PortalRuntimeConfigService) {}

   @Public()
   @Get('context')
   @ApiOperation({
      summary: 'Resolve portal existence and authentication requirement'
   })
   @ApiOkResponse({
      schema: {
         example: {
            portalName: 'metabank',
            locale: 'fa',
            authenticationRequired: true,
            favicon: 'portal-favicon-asset-id'
         }
      }
   })
   context(
      @Param('portalName') portalName: string,
      @Param('lang') lang: string,
      @PortalContext() context: PortalContextValue
   ): Promise<PortalRouteContext> {
      return this.runtime.routeContext(portalName, lang, context.channel);
   }

   @Public()
   @Get('config')
   config(
      @Param('portalName') portalName: string,
      @Param('lang') lang: string
   ): unknown {
      return this.runtime.runtimeConfig(portalName, lang);
   }

   @Public()
   @Get('auth-config')
   authConfig(
      @Param('portalName') portalName: string,
      @Param('lang') lang: string
   ): unknown {
      return this.runtime.authConfig(portalName, lang);
   }
}

@ApiTags('Portal / Runtime configuration')
@Controller('portal')
export class PortalDomainController {
   constructor(private readonly access: PortalAccessService) {}

   @Public()
   @Get('domain-context')
   @ResolvePortalFromDomain()
   @ApiOperation({ summary: 'Resolve the active portal from request hostname' })
   @ApiOkResponse({
      schema: { example: { portalName: 'metati', locale: 'fa' } }
   })
   domainContext(@Req() request: Request): Promise<PortalDomainContext> {
      return this.access.resolveDomain(request.hostname);
   }
}
