import type { PortalThemeRequest } from '../types/portal-user-theme.controller.types';
import {
   Body,
   Controller,
   Get,
   Header,
   Put,
   Req,
   UnauthorizedException
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { PortalUserThemePreference } from '@metabase-workspace/control/contracts';

import { SelectPortalUserThemeDto } from '../dto/portal-user-theme.dto';
import { PortalUserThemeService } from '../service/portal-user-theme.service';

@ApiTags('Authentication / Portal theme')
@Controller('auth/portal/theme')
export class PortalUserThemeController {
   constructor(private readonly themes: PortalUserThemeService) {}

   @Get()
   @Header('Cache-Control', 'no-store')
   @ApiOperation({ summary: 'Get the current portal user theme' })
   @ApiOkResponse({
      schema: { example: { portalName: 'metati', name: 'sport' } }
   })
   current(
      @Req() request: PortalThemeRequest
   ): Promise<PortalUserThemePreference> {
      return this.themes.current(this.sessionId(request));
   }

   @Put()
   @Header('Cache-Control', 'no-store')
   @ApiOperation({ summary: 'Set the current portal user theme' })
   @ApiOkResponse({
      schema: { example: { portalName: 'metati', name: 'nature' } }
   })
   select(
      @Req() request: PortalThemeRequest,
      @Body() dto: SelectPortalUserThemeDto
   ): Promise<PortalUserThemePreference> {
      return this.themes.select(this.sessionId(request), dto.name);
   }

   private sessionId(request: PortalThemeRequest): string {
      const sessionId = request.cookies?.mb_session;
      if (request.user?.authSource !== 'portal' || !sessionId) {
         throw new UnauthorizedException('missing_portal_session');
      }
      return sessionId;
   }
}
