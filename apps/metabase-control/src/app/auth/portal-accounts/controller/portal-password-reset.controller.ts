import type { PasswordResetRequest } from '../types/portal-password-reset.controller.types';
import { Body, Controller, Headers, Post, Req, Res } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import {
   CompletePortalPasswordResetDto,
   StartPortalPasswordResetDto,
   VerifyPortalOtpDto
} from '../../session/dto/auth.dto';
import { Public } from '../../access/decorator/public.decorator';
import { PortalAccountService } from '../service/portal-account.service';
import { AuthCookieService } from '../../session/service/auth-cookie.service';

import { PortalProjectPipe } from '../../session/pipe/portal-project.pipe';

@ApiTags('Authentication / فراموشی رمز عبور')
@Public()
@Controller('auth/portal/password-reset')
export class PortalPasswordResetController {
   constructor(
      private readonly account: PortalAccountService,
      private readonly cookies: AuthCookieService,
      private readonly portalProject: PortalProjectPipe
   ) {}

   @Post('start')
   @ApiOperation({ summary: 'شروع فراموشی رمز عبور و ارسال OTP' })
   @ApiHeader({ name: 'X-Metabase-Portal', required: true })
   async start(
      @Headers('x-metabase-portal') projectHeader: string | undefined,
      @Body() dto: StartPortalPasswordResetDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ phone: string; expiresIn: number; otpLength: number }> {
      this.cookies.preventCaching(res);
      const project = this.portalProject.transform(projectHeader);
      const challenge = await this.account.startPasswordReset(project, dto);
      this.cookies.setPasswordResetChallenge(res, challenge.challengeId);
      return {
         phone: dto.phone,
         expiresIn: challenge.expiresIn,
         otpLength: challenge.otpLength
      };
   }

   @Post('verify')
   @ApiOperation({ summary: 'تأیید OTP فراموشی رمز عبور' })
   async verify(
      @Req() req: PasswordResetRequest,
      @Body() dto: VerifyPortalOtpDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const challengeId = this.cookies.passwordResetState(
         req.cookies,
         'challenge'
      );
      const verified = await this.account.verifyPasswordReset(
         challengeId,
         dto.otp
      );
      this.cookies.setPasswordResetToken(
         res,
         verified.resetToken,
         verified.expiresIn
      );
      return { ok: true };
   }

   @Post('resend')
   @ApiOperation({ summary: 'ارسال مجدد OTP بازیابی رمز عبور' })
   async resend(
      @Req() req: PasswordResetRequest,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const challengeId = this.cookies.passwordResetState(
         req.cookies,
         'challenge'
      );
      await this.account.resendPasswordReset(challengeId);
      this.cookies.setPasswordResetChallenge(res, challengeId);
      return { ok: true };
   }

   @Post('complete')
   @ApiOperation({ summary: 'ثبت رمز عبور جدید' })
   async complete(
      @Req() req: PasswordResetRequest,
      @Body() dto: CompletePortalPasswordResetDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const resetToken = this.cookies.passwordResetState(req.cookies, 'reset');
      await this.account.completePasswordReset(resetToken, dto.password);
      this.cookies.clearPasswordReset(res);
      return { ok: true };
   }
}
