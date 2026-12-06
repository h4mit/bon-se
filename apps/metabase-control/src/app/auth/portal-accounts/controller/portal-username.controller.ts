import {
   Body,
   Controller,
   Headers,
   HttpCode,
   Post,
   Req,
   Res
} from '@nestjs/common';
import {
   ApiHeader,
   ApiOkResponse,
   ApiOperation,
   ApiTags
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../../access/decorator/public.decorator';
import { MetapodAuthClient } from '../../integration/metapod/client/metapod-auth.client';
import { PortalProjectPipe } from '../../session/pipe/portal-project.pipe';
import { AuthCookieService } from '../../session/service/auth-cookie.service';
import {
   ForgotPortalUsernameDto,
   VerifyForgotPortalUsernameDto
} from '../dto/portal-username.dto';
import type {
   UsernameForgotRequest,
   UsernameForgotResponse
} from '../types/portal-username.controller.types';

/**
 * Username recovery is validated by Metapod; its error code and message reach
 * the browser unchanged.
 */
@ApiTags('Authentication / فراموشی نام کاربری')
@Public()
@Controller('auth/portal/username/forgot')
export class PortalUsernameController {
   constructor(
      private readonly metapod: MetapodAuthClient,
      private readonly cookies: AuthCookieService,
      private readonly portalProject: PortalProjectPipe
   ) {}

   @Post()
   @HttpCode(200)
   @ApiOperation({ summary: 'شروع بازیابی نام کاربری با شماره موبایل' })
   @ApiHeader({ name: 'X-Metabase-Portal', required: true })
   @ApiOkResponse({
      schema: {
         type: 'object',
         properties: {
            expiresIn: { type: 'integer', example: 120 },
            otpLength: { type: 'integer', example: 5 },
            resendAfter: { type: 'integer', example: 60 }
         }
      }
   })
   async forgot(
      @Headers('x-metabase-portal') projectHeader: string | undefined,
      @Body() dto: ForgotPortalUsernameDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<UsernameForgotResponse> {
      this.cookies.preventCaching(res);
      const project = this.portalProject.transform(projectHeader);
      const challenge = await this.metapod.forgotUsername(project, dto.phone);
      this.cookies.setUsernameForgot(
         res,
         challenge.challengeId,
         challenge.expiresIn
      );
      return {
         expiresIn: challenge.expiresIn,
         otpLength: challenge.otpLength,
         resendAfter: challenge.resendAfter
      };
   }

   @Post('verify')
   @HttpCode(200)
   @ApiOperation({
      summary: 'ثبت نام کاربری جدید با OTP؛ پس از موفقیت ورود مجدد لازم است'
   })
   @ApiOkResponse({
      schema: {
         type: 'object',
         properties: { ok: { type: 'boolean', example: true } }
      }
   })
   async verify(
      @Req() req: UsernameForgotRequest,
      @Body() dto: VerifyForgotPortalUsernameDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const challengeId = this.cookies.usernameForgotChallenge(req.cookies);
      await this.metapod.verifyForgotUsername(
         challengeId,
         dto.otp,
         dto.username
      );
      this.cookies.clearAuth(res);
      return { ok: true };
   }
}
