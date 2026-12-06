import { Injectable, Logger } from '@nestjs/common';
import type { Response } from 'express';
import type { AuthCookies } from '../types/auth-cookie.service.types';
import { AuthCookieService } from './auth-cookie.service';
import { PortalSessionService } from './portal-session.service';

/**
 * Reissues the portal access token from the user's current Keycloak profile,
 * for requests that may have changed it (e.g. completing KYC), so pages and
 * menus filtered by the token's KYC level follow without a new sign-in.
 */
@Injectable()
export class PortalSessionRefreshService {
   constructor(
      private readonly sessions: PortalSessionService,
      private readonly cookies: AuthCookieService,
      private readonly logger: Logger
   ) {}

   /**
    * Sets the new `b3_access`/`b3_viewer` cookies on `res`. Never throws: the
    * request that triggered it already succeeded, and the next `/me` or
    * refresh catches up if this fails.
    */
   async refresh(
      req: { cookies?: AuthCookies },
      res: Response
   ): Promise<boolean> {
      const sessionId = req.cookies?.b3_session;
      if (!sessionId) return false;
      try {
         const { accessToken } = await this.sessions.profile(sessionId);
         this.cookies.setAccess(res, accessToken);
         return true;
      } catch (error) {
         this.logger.warn(
            `Portal session not refreshed after a session-changing request (${error instanceof Error ? error.message : String(error)})`
         );
         return false;
      }
   }
}
