import type { ControlProfile } from '../types/control-auth.controller.types';
import {
   Body,
   Controller,
   Get,
   Post,
   Put,
   Req,
   Res,
   UnauthorizedException
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthClaims } from '@metabase-workspace/control/contracts';
import {
   AccessTokenService,
   accessTokenExpiry
} from '../../access/service/access-token.service';
import { Public } from '../../access/decorator/public.decorator';
import {
   ChangeControlPasswordDto,
   SetupControlSuperAdminDto
} from '../../control-users/dto/control-user.dto';
import { ControlUserService } from '../../control-users/service/control-user.service';
import { AuthCookieService } from '../service/auth-cookie.service';
import { ControlLoginDto } from '../dto/auth.dto';
import type { AuthRequest } from '../types/auth-request.types';

@ApiTags('Authentication / ورود و احراز هویت')
@Controller('auth/control')
export class ControlAuthController {
   constructor(
      private readonly controlUsers: ControlUserService,
      private readonly tokens: AccessTokenService,
      private readonly cookies: AuthCookieService
   ) {}

   @Public()
   @Get('setup')
   @ApiOperation({ summary: 'بررسی امکان راه‌اندازی اولین Super Admin' })
   async setupStatus(): Promise<{ available: boolean }> {
      return { available: await this.controlUsers.setupAvailable() };
   }

   @Public()
   @Post('setup')
   @ApiOperation({ summary: 'ایجاد یک‌باره اولین Super Admin' })
   async setup(
      @Body() dto: SetupControlSuperAdminDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<ControlProfile & { csrfToken: string }> {
      this.cookies.preventCaching(res);
      const { claims } = await this.controlUsers.setupInitialSuperAdmin(
         dto.phone,
         dto.password
      );
      return {
         ...profile(claims, true),
         csrfToken: this.startSession(res, claims)
      };
   }

   @Public()
   @Post('login')
   @ApiOperation({ summary: 'ورود داخلی control portal با phone/password' })
   async login(
      @Body() dto: ControlLoginDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<ControlProfile & { csrfToken: string }> {
      this.cookies.preventCaching(res);
      const { claims, mustChangePassword } =
         await this.controlUsers.authenticate(dto.phone, dto.password);
      return {
         ...profile(claims, mustChangePassword),
         csrfToken: this.startSession(res, claims)
      };
   }

   @Get('me')
   @ApiOperation({ summary: 'پروفایل نشست جاری control portal' })
   me(
      @Req() req: AuthRequest,
      @Res({ passthrough: true }) res: Response
   ): ControlProfile {
      this.cookies.preventCaching(res);
      const claims = currentUser(req);
      return profile(claims, claims.mustChangePassword === true);
   }

   @Put('password')
   @ApiOperation({ summary: 'تغییر رمز عبور کاربر Control Portal' })
   async changePassword(
      @Req() req: AuthRequest,
      @Body() dto: ChangeControlPasswordDto,
      @Res({ passthrough: true }) res: Response
   ): Promise<ControlProfile> {
      const claims = currentUser(req);
      await this.controlUsers.changeOwnPassword(
         claims.phone,
         dto.currentPassword,
         dto.newPassword
      );
      const next = {
         ...claims,
         mustChangePassword: false,
         exp: accessTokenExpiry()
      };
      this.cookies.setAccess(res, this.tokens.encode(next));
      this.cookies.preventCaching(res);
      return profile(next, false);
   }

   /**
    * Replaces any customer-portal session first: both applications may share
    * a browser hostname in local or consolidated deployments.
    */
   private startSession(res: Response, claims: AuthClaims): string {
      this.cookies.clearAuth(res);
      this.cookies.setAccess(res, this.tokens.encode(claims));
      return this.cookies.setCsrf(res);
   }
}

function currentUser(req: AuthRequest): AuthClaims {
   if (!req.user) throw new UnauthorizedException('missing_token');
   return req.user;
}

function profile(
   claims: AuthClaims,
   mustChangePassword: boolean
): ControlProfile {
   return {
      phone: claims.phone,
      roles: claims.roles,
      permissions: claims.permissions,
      mustChangePassword
   };
}
