import {
   Body,
   Controller,
   ForbiddenException,
   Get,
   Headers,
   Post,
   Req,
   Res,
   UnauthorizedException
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../../access/decorator/public.decorator';
import { AuthCookieService } from '../service/auth-cookie.service';
import {
   ChangePortalPasswordDto,
   SetFirstPortalPasswordDto,
   StartPortalLoginDto,
   VerifyPortalOtpDto
} from '../dto/auth.dto';
import { clientIp } from '../helper/auth-request';
import type { AuthRequest } from '../types/auth-request.types';
import { PortalProjectPipe } from '../pipe/portal-project.pipe';
import { PortalSessionService } from '../service/portal-session.service';
import type { IssuedSession } from '../types/portal-session.service.types';
import type { VerifyOtpResponse } from '../types/portal-auth.controller.types';

@ApiTags('Authentication / ورود و احراز هویت')
@Controller('auth/portal')
export class PortalAuthController {
   constructor(
      private readonly sessions: PortalSessionService,
      private readonly cookies: AuthCookieService,
      private readonly portalProject: PortalProjectPipe
   ) {}

   @Public()
   @Post('start')
   @ApiOperation({ summary: 'شروع ورود پورتال و ارسال OTP از طریق Keycloak' })
   @ApiHeader({
      name: 'X-Bon3-Portal',
      required: true,
      description: 'نام فنی پورتال جاری؛ به project Keycloak نگاشت می‌شود'
   })
   async start(
      @Headers('x-bon3-portal') projectHeader: string | undefined,
      @Body() dto: StartPortalLoginDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ expiresIn: number; otpLength: number }> {
      this.cookies.preventCaching(res);
      const project = this.portalProject.transform(projectHeader);
      const challenge = await this.sessions.startLogin(project, dto);
      this.cookies.setLoginChallenge(res, {
         challengeId: challenge.challengeId,
         loginIdentifier: dto.username,
         portalName: project
      });
      return { expiresIn: challenge.expiresIn, otpLength: challenge.otpLength };
   }

   @Public()
   @Post('resend-otp')
   @ApiOperation({ summary: 'ارسال مجدد OTP ورود پورتال' })
   async resendOtp(
      @Req() req: AuthRequest,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const challenge = this.cookies.loginChallenge(req.cookies);
      await this.sessions.resendOtp(challenge.challengeId);
      this.cookies.setLoginChallenge(res, challenge);
      return { ok: true };
   }

   @Public()
   @Post('verify-otp')
   @ApiOperation({
      summary:
         'تأیید OTP و ایجاد نشست پورتال؛ در اولین ورود با رمز موقت، به‌جای نشست تغییر اجباری رمز را می‌خواهد'
   })
   async verifyOtp(
      @Req() req: AuthRequest,
      @Body() dto: VerifyPortalOtpDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<VerifyOtpResponse> {
      this.cookies.preventCaching(res);
      const challenge = this.cookies.loginChallenge(req.cookies);
      const completion = await this.sessions.completeLogin(challenge, dto.otp, {
         userAgent: req.headers['user-agent'],
         ipAddress: clientIp(req)
      });
      this.cookies.clearLoginChallenge(res);
      if (completion.kind === 'password_change_required') {
         this.cookies.setPasswordChange(
            res,
            {
               passwordChangeToken: completion.passwordChangeToken,
               portalName: challenge.portalName
            },
            completion.expiresIn
         );
         return {
            ok: true,
            passwordChangeRequired: true,
            expiresIn: completion.expiresIn
         };
      }
      this.setSessionCookies(res, completion.session);
      return { ok: true };
   }

   @Public()
   @Post('first-password')
   @ApiOperation({
      summary:
         'ثبت رمز دائمی پس از اولین ورود با رمز موقت؛ نشستی باز نمی‌کند و کاربر دوباره وارد می‌شود'
   })
   @ApiHeader({
      name: 'X-Bon3-Portal',
      required: true,
      description: 'نام فنی پورتال جاری؛ باید با پورتال شروع ورود یکسان باشد'
   })
   async firstPassword(
      @Headers('x-bon3-portal') projectHeader: string | undefined,
      @Req() req: AuthRequest,
      @Body() dto: SetFirstPortalPasswordDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const project = this.portalProject.transform(projectHeader);
      const change = this.cookies.passwordChange(req.cookies);
      if (change.portalName !== project)
         throw new UnauthorizedException('invalid_password_change');
      await this.sessions.setFirstPassword(change.passwordChangeToken, dto);
      this.cookies.clearPasswordChange(res);
      return { ok: true };
   }

   @Public()
   @Post('refresh')
   @ApiOperation({ summary: 'تمدید نشست پورتال با refresh token سمت سرور' })
   async refresh(
      @Req() req: AuthRequest,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      // A visitor without a session has nothing to protect: not a CSRF failure.
      const sessionId = req.cookies?.b3_session;
      if (!sessionId) throw new UnauthorizedException('missing_session');
      if (
         !req.cookies?.b3_csrf ||
         req.headers['x-csrf-token'] !== req.cookies.b3_csrf
      )
         throw new ForbiddenException('csrf_invalid');
      const accessToken = req.cookies.b3_access;
      if (!accessToken) throw new UnauthorizedException('missing_token');

      const rotation = await this.sessions.rotate(sessionId, accessToken);
      if ('reason' in rotation)
         throw new UnauthorizedException(rotation.reason);
      this.setSessionCookies(res, { ...rotation, sessionId });
      return { ok: true };
   }

   @Get('me')
   @ApiOperation({ summary: 'اطلاعات و دسترسی‌های نشست جاری پورتال' })
   @ApiResponse({
      status: 200,
      description:
         'The profile includes portalName from the verified Bon3 session.'
   })
   async me(
      @Req() req: AuthRequest,
      @Res({ passthrough: true }) res: Response
   ): Promise<Record<string, unknown>> {
      this.cookies.preventCaching(res);
      const sessionId =
         req.cookies?.b3_session ?? (await this.recoverSession(req, res));
      const { body, accessToken } = await this.sessions.profile(sessionId);
      this.cookies.setAccess(res, accessToken);
      return body;
   }

   @Post('logout')
   @ApiOperation({ summary: 'خروج ویجت ورود از نشست پورتال جاری' })
   @ApiHeader({ name: 'X-Bon3-Portal', required: true, example: 'retail' })
   @ApiHeader({
      name: 'X-CSRF-Token',
      required: true,
      description: 'Current b3_csrf cookie value'
   })
   @ApiResponse({
      status: 201,
      description: 'The matching portal session was revoked.'
   })
   async logout(
      @Headers('x-bon3-portal') projectHeader: string | undefined,
      @Req() req: AuthRequest,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const project = this.portalProject.transform(projectHeader);
      const { b3_session, b3_access } = req.cookies ?? {};
      if (!b3_session || !b3_access || req.user?.authSource !== 'portal')
         throw new UnauthorizedException('invalid_session');
      await this.sessions.logoutFromPortal(b3_session, b3_access, project);
      this.cookies.clearAuth(res);
      return { ok: true };
   }

   @Post('change-password')
   @ApiOperation({ summary: 'تغییر رمز عبور کاربر پورتال از طریق Keycloak' })
   async changePassword(
      @Req() req: AuthRequest,
      @Body() dto: ChangePortalPasswordDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const sessionId = req.cookies?.b3_session;
      if (!sessionId) throw new UnauthorizedException('missing_session');
      await this.sessions.changePassword(sessionId, dto);
      return { ok: true };
   }

   @Post('check-credentials')
   @ApiOperation({
      summary: 'بررسی نام کاربری و رمز عبور نشست جاری از طریق Keycloak'
   })
   @ApiHeader({
      name: 'X-Bon3-Portal',
      required: true,
      description: 'نام فنی پورتال جاری؛ باید با نشست احراز‌شده یکسان باشد'
   })
   async checkCredentials(
      @Headers('x-bon3-portal') projectHeader: string | undefined,
      @Req() req: AuthRequest,
      @Body() dto: StartPortalLoginDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<{ ok: true }> {
      this.cookies.preventCaching(res);
      const sessionId = req.cookies?.b3_session;
      if (!sessionId) throw new UnauthorizedException('missing_session');
      const project = this.portalProject.transform(projectHeader);
      await this.sessions.checkCredentials(sessionId, project, dto);
      return { ok: true };
   }

   /**
    * A portal user who still holds the access cookie but lost the session
    * cookie gets it back, bound to the remaining access token lifetime.
    */
   private async recoverSession(
      req: AuthRequest,
      res: Response
   ): Promise<string> {
      const accessToken = req.cookies?.b3_access;
      const sessionId = await this.sessions.recoverSessionId(
         req.user,
         accessToken
      );
      if (!sessionId || !accessToken || !req.user)
         throw new UnauthorizedException('missing_session');
      this.cookies.setSession(
         res,
         accessToken,
         this.cookies.newCsrfToken(),
         sessionId,
         Math.max(req.user.exp - Math.floor(Date.now() / 1000), 1)
      );
      return sessionId;
   }

   private setSessionCookies(res: Response, session: IssuedSession): void {
      this.cookies.setSession(
         res,
         session.accessToken,
         this.cookies.newCsrfToken(),
         session.sessionId,
         session.refreshExpiresIn
      );
   }
}
