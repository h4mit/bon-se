import type { RegistrationRequest } from '../types/partner-registration.controller.types';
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
   CompletePartnerRegistrationDto,
   StartPartnerRegistrationDto,
   VerifyPortalOtpDto
} from '../../session/dto/auth.dto';
import { Public } from '../../access/decorator/public.decorator';
import { PartnerRegistrationService } from '../service/partner-registration.service';
import { AuthCookieService } from '../../session/service/auth-cookie.service';

import { PortalProjectPipe } from '../../session/pipe/portal-project.pipe';

@ApiTags('Authentication / ثبت‌نام پورتال همکار')
@Public()
@Controller('auth/portal/partner/register')
export class PartnerRegistrationController {
   constructor(
      private readonly registration: PartnerRegistrationService,
      private readonly cookies: AuthCookieService,
      private readonly portalProject: PortalProjectPipe
   ) {}

   @Post()
   @ApiOperation({ summary: 'شروع ثبت‌نام پورتال همکار و ارسال OTP' })
   @ApiHeader({ name: 'X-Bon3-Portal', required: true })
   async start(
      @Headers('x-bon3-portal') projectHeader: string | undefined,
      @Body() dto: StartPartnerRegistrationDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{
      parentPhoneNumber: string;
      expiresIn: number;
      otpLength: number;
   }> {
      this.cookies.preventCaching(res);
      this.portalProject.transform(projectHeader);
      const registration = await this.registration.start(dto);
      this.cookies.setPartnerRegistrationChallenge(
         res,
         registration.challengeId
      );
      return {
         parentPhoneNumber: dto.parentPhoneNumber,
         expiresIn: registration.expiresIn,
         otpLength: registration.otpLength
      };
   }

   @Post('verify')
   @ApiOperation({ summary: 'تأیید OTP ثبت‌نام پورتال همکار' })
   async verify(
      @Req() req: RegistrationRequest,
      @Body() dto: VerifyPortalOtpDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const challengeId = this.challengeId(req);
      await this.registration.verify(challengeId, dto.otp);
      return { ok: true };
   }

   @Post('resend')
   @ApiOperation({ summary: 'ارسال مجدد OTP ثبت‌نام پورتال همکار' })
   async resend(
      @Req() req: RegistrationRequest,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const challengeId = this.challengeId(req);
      await this.registration.resend(challengeId);
      this.cookies.setPartnerRegistrationChallenge(res, challengeId);
      return { ok: true };
   }

   @Post('complete')
   @ApiOperation({ summary: 'تکمیل و فعال‌سازی حساب پورتال همکار' })
   @ApiHeader({ name: 'X-Bon3-Portal', required: true })
   async complete(
      @Headers('x-bon3-portal') projectHeader: string | undefined,
      @Req() req: RegistrationRequest,
      @Body() dto: CompletePartnerRegistrationDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      this.portalProject.transform(projectHeader);
      if (dto.password !== dto.passwordConfirmation)
         throw new BadRequestException('password_confirmation_mismatch');
      await this.registration.complete(this.challengeId(req), dto);
      this.cookies.clearPartnerRegistrationChallenge(res);
      return { ok: true };
   }

   private challengeId(req: RegistrationRequest): string {
      return this.cookies.partnerRegistrationChallenge(req.cookies);
   }
}
