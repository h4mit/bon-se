import { labelRequest } from '../../../observability/tracing/helper/request-span';
import {
   type CanActivate,
   type ExecutionContext,
   ForbiddenException,
   Injectable,
   UnauthorizedException
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { ControlUserService } from '../../control-users/service/control-user.service';
import { AuthCookieService } from '../../session/service/auth-cookie.service';
import { appAccessToken } from '../../session/helper/auth-request';
import type { AuthRequest } from '../../session/types/auth-request.types';
import { PortalSessionService } from '../../session/service/portal-session.service';
import { AccessTokenService } from '../service/access-token.service';
import { PUBLIC_KEY } from '../decorator/public.decorator';

/** Control routes a user who must change their password may still reach. */
const PASSWORD_CHANGE_PATHS = new Set([
   '/auth/control/me',
   '/auth/control/password',
   '/auth/control/login',
   '/auth/control/setup'
]);

/**
 * Authenticates every request. Portal users are authenticated through their
 * server-held session (refreshed transparently); control users and bearer
 * clients through the signed access token. Control routes additionally
 * reload the operator's authoritative claims from the database.
 */
@Injectable()
export class AuthGuard implements CanActivate {
   constructor(
      private readonly reflector: Reflector,
      private readonly tokens: AccessTokenService,
      private readonly portalSessions: PortalSessionService,
      private readonly controlUsers: ControlUserService,
      private readonly cookies: AuthCookieService
   ) {}

   async canActivate(context: ExecutionContext): Promise<boolean> {
      const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
         context.getHandler(),
         context.getClass()
      ]);
      const http = context.switchToHttp();
      const req = http.getRequest<AuthRequest>();
      const res = http.getResponse<Response>();
      if (isPublic) {
         await this.attachOptionalClaims(req, res);
         return true;
      }
      await this.authenticate(req, res);
      await this.enforceControlIdentity(req);
      if (req.user?.phone)
         labelRequest(req, { 'bon3.user.phone': req.user.phone });
      return true;
   }

   private async authenticate(req: AuthRequest, res: Response): Promise<void> {
      const sessionId = req.cookies?.b3_session;
      if (sessionId) {
         const accessToken = req.cookies?.b3_access;
         if (!accessToken) throw new UnauthorizedException('missing_token');
         const session = await this.portalSessions.authenticate(
            sessionId,
            accessToken
         );
         if (session.rotated) {
            this.cookies.setSession(
               res,
               session.rotated.accessToken,
               this.cookies.newCsrfToken(),
               sessionId,
               session.rotated.refreshExpiresIn
            );
            if (req.cookies)
               req.cookies.b3_access = session.rotated.accessToken;
         }
         req.user = session.claims;
      } else {
         const token = appAccessToken(req);
         if (!token) throw new UnauthorizedException('missing_token');
         const claims = this.tokens.decode(token);
         if (claims.authSource === 'portal') {
            const recovered = await this.portalSessions.recoverSessionId(
               claims,
               token
            );
            if (!recovered) throw new UnauthorizedException('invalid_session');
            req.user = (
               await this.portalSessions.authenticate(recovered, token)
            ).claims;
         } else {
            req.user = claims;
         }
      }
   }

   /** Public routes still see the caller, but never fail on bad credentials. */
   private async attachOptionalClaims(
      req: AuthRequest,
      res: Response
   ): Promise<void> {
      const hasCredentials = Boolean(
         req.headers.authorization ||
         req.cookies?.b3_access ||
         req.cookies?.b3_session
      );
      if (hasCredentials) {
         try {
            await this.authenticate(req, res);
            await this.enforceControlIdentity(req);
         } catch {
            req.user = undefined;
         }
      }
   }

   private async enforceControlIdentity(req: AuthRequest): Promise<void> {
      const path = req.path.replace(/^\/api(?=\/)/, '');
      if (isControlRoute(path)) {
         if (req.user?.authSource !== 'control') {
            throw new UnauthorizedException('invalid_control_identity');
         }
         const claims = await this.controlUsers.authoritativeClaims(
            req.user.phone
         );
         if (!claims) throw new UnauthorizedException('control_user_inactive');
         req.user = claims;
         if (claims.mustChangePassword && !PASSWORD_CHANGE_PATHS.has(path)) {
            throw new ForbiddenException('control_password_change_required');
         }
      }
   }
}

function isControlRoute(path: string): boolean {
   return (
      path === '/admin' ||
      path.startsWith('/admin/') ||
      path === '/auth/control' ||
      path.startsWith('/auth/control/')
   );
}
