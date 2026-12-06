import { Controller, Get, Post, Req, Res } from '@nestjs/common';
import {
   ApiBearerAuth,
   ApiOperation,
   ApiResponse,
   ApiTags
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CsrfExempt } from '../../access/decorator/csrf-exempt.decorator';
import { Public } from '../../access/decorator/public.decorator';
import { AuthCookieService } from '../service/auth-cookie.service';
import { appAccessToken } from '../helper/auth-request';
import type { AuthRequest } from '../types/auth-request.types';
import { PortalSessionService } from '../service/portal-session.service';

@ApiTags('Authentication / نشست')
@Controller('auth')
export class SessionController {
   constructor(
      private readonly sessions: PortalSessionService,
      private readonly cookies: AuthCookieService
   ) {}

   @Public()
   @Get('csrf')
   @ApiOperation({ summary: 'دریافت توکن امنیتی (CSRF Token)' })
   @ApiResponse({ status: 200, description: 'توکن با موفقیت تولید شد' })
   csrf(@Res({ passthrough: true }) res: Response): { csrfToken: string } {
      this.cookies.preventCaching(res);
      return { csrfToken: this.cookies.setCsrf(res) };
   }

   @Post('logout')
   @CsrfExempt()
   @ApiBearerAuth('access-token')
   @ApiOperation({
      summary: 'خروج از سیستم',
      description:
         'Logout accepts the cookie-authenticated widget request without a CSRF header, revokes the server-held Keycloak refresh token, and clears local auth cookies.'
   })
   async logout(
      @Req() req: AuthRequest,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      try {
         await this.sessions.logout(
            req.cookies?.b3_session,
            appAccessToken(req)
         );
      } finally {
         this.cookies.clearAuth(res);
      }
      return { ok: true };
   }
}
