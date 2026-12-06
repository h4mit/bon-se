import type { RegistrationRequest } from '../types/metati-registration.controller.types';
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
   CompleteMetatiRegistrationDto,
   StartMetatiRegistrationDto,
   VerifyPortalOtpDto
} from '../../session/dto/auth.dto';
import { Public } from '../../access/decorator/public.decorator';
import { MetatiRegistrationService } from '../service/metati-registration.service';
import { AuthCookieService } from '../../session/service/auth-cookie.service';

import { PortalProjectPipe } from '../../session/pipe/portal-project.pipe';

@ApiTags('Authentication / ثبت‌نام متاتی')
@Public()
@Controller('auth/portal/metati/register')
export class MetatiRegistrationController {
   constructor(
      private readonly registration: MetatiRegistrationService,
      private readonly cookies: AuthCookieService,
      private readonly portalProject: PortalProjectPipe
   ) {}

   @Post()
   @ApiOperation({ summary: 'شروع ثبت‌نام متاتی و ارسال OTP' })
   @ApiHeader({ name: 'X-Metabase-Portal', required: true })
   async start(
      @Headers('x-metabase-portal') projectHeader: string | undefined,
      @Body() dto: StartMetatiRegistrationDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{
      parentPhoneNumber: string;
      expiresIn: number;
      otpLength: number;
   }> {
      this.cookies.preventCaching(res);
      this.portalProject.transform(projectHeader);
      const registration = await this.registration.start(dto);
      this.cookies.setMetatiRegistrationChallenge(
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
   @ApiOperation({ summary: 'تأیید OTP ثبت‌نام متاتی' })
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
   @ApiOperation({ summary: 'ارسال مجدد OTP ثبت‌نام متاتی' })
   async resend(
      @Req() req: RegistrationRequest,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const challengeId = this.challengeId(req);
      await this.registration.resend(challengeId);
      this.cookies.setMetatiRegistrationChallenge(res, challengeId);
      return { ok: true };
   }

   @Post('complete')
   @ApiOperation({ summary: 'تکمیل و فعال‌سازی حساب متاتی' })
   @ApiHeader({ name: 'X-Metabase-Portal', required: true })
   async complete(
      @Headers('x-metabase-portal') projectHeader: string | undefined,
      @Req() req: RegistrationRequest,
      @Body() dto: CompleteMetatiRegistrationDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      this.portalProject.transform(projectHeader);
      if (dto.password !== dto.passwordConfirmation)
         throw new BadRequestException('password_confirmation_mismatch');
      await this.registration.complete(this.challengeId(req), dto);
      this.cookies.clearMetatiRegistrationChallenge(res);
      return { ok: true };
   }

   private challengeId(req: RegistrationRequest): string {
      return this.cookies.metatiRegistrationChallenge(req.cookies);
   }
}
