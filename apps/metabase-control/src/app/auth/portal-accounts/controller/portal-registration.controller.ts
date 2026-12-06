import type { RegistrationRequest } from '../types/portal-registration.controller.types';
import {
   BadRequestException,
   Body,
   Controller,
   Headers,
   Post,
   Req,
   Res
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import {
   StartPortalRegistrationDto,
   VerifyPortalOtpDto
} from '../../session/dto/auth.dto';
import { Public } from '../../access/decorator/public.decorator';
import { PortalAccountService } from '../service/portal-account.service';
import { AuthCookieService } from '../../session/service/auth-cookie.service';

import { PortalProjectPipe } from '../../session/pipe/portal-project.pipe';

@ApiTags('Authentication / ثبت‌نام')
@Public()
@Controller('auth/portal/register')
export class PortalRegistrationController {
   constructor(
      private readonly account: PortalAccountService,
      private readonly cookies: AuthCookieService,
      private readonly portalProject: PortalProjectPipe
   ) {}

   @Post()
   @ApiOperation({ summary: 'شروع ثبت‌نام و ارسال OTP از طریق Metapod' })
   @ApiHeader({ name: 'X-Metabase-Portal', required: true })
   async start(
      @Headers('x-metabase-portal') projectHeader: string | undefined,
      @Body() dto: StartPortalRegistrationDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ phone: string; expiresIn: number; otpLength: number }> {
      this.cookies.preventCaching(res);
      const project = this.portalProject.transform(projectHeader);
      if (dto.password !== dto.passwordConfirmation)
         throw new BadRequestException('password_confirmation_mismatch');
      const challenge = await this.account.startRegistration(project, dto);
      this.cookies.setRegistrationChallenge(res, challenge.challengeId);
      return {
         phone: dto.phone,
         expiresIn: challenge.expiresIn,
         otpLength: challenge.otpLength
      };
   }

   @Post('verify')
   @ApiOperation({ summary: 'تأیید OTP و فعال‌سازی حساب ثبت‌نام‌شده' })
   async verify(
      @Req() req: RegistrationRequest,
      @Body() dto: VerifyPortalOtpDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const challengeId = this.cookies.registrationChallenge(req.cookies);
      await this.account.verifyRegistration(challengeId, dto.otp);
      this.cookies.clearRegistrationChallenge(res);
      return { ok: true };
   }

   @Post('resend')
   @ApiOperation({ summary: 'ارسال مجدد OTP ثبت‌نام' })
   async resend(
      @Req() req: RegistrationRequest,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const challengeId = this.cookies.registrationChallenge(req.cookies);
      await this.account.resendRegistration(challengeId);
      this.cookies.setRegistrationChallenge(res, challengeId);
      return { ok: true };
   }
}
