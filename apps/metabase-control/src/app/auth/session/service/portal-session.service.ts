import type {
   ClientContext,
   LoginCompletion,
   SessionRotation,
   AuthenticatedSession,
   PortalProfile
} from '../types/portal-session.service.types';
import {
   BadRequestException,
   Injectable,
   UnauthorizedException
} from '@nestjs/common';
import type {
   AuthClaims,
   MetapodIdentity
} from '@metabase-workspace/control/contracts';
import { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import { AccessTokenService } from '../../access/service/access-token.service';
import { backendRoles } from '../../access/policy/auth-roles';
import {
   type MetapodChallenge,
   MetapodAuthClient
} from '../../integration/metapod/client/metapod-auth.client';
import type { LoginChallengeState } from '../types/auth-cookie.service.types';
import { PortalSessionRepository } from '../repository/portal-session.repository';

/**
 * Portal sign-in through Metapod and the server-held session behind it: the
 * browser only ever holds the app token and an opaque session id, while
 * Metapod tokens stay encrypted in the session store.
 */
@Injectable()
export class PortalSessionService {
   /** In-flight rotations, so concurrent requests refresh a session once. */
   private readonly rotations: Record<
      string,
      Promise<SessionRotation> | undefined
   > = {};

   constructor(
      private readonly metapod: MetapodAuthClient,
      private readonly sessions: PortalSessionRepository,
      private readonly tokens: AccessTokenService,
      private readonly portals: PortalCatalogService
   ) {}

   startLogin(
      project: string,
      credentials: { username: string; password: string }
   ): Promise<MetapodChallenge> {
      return this.metapod.startLogin(project, credentials);
   }

   resendOtp(challengeId: string): Promise<void> {
      return this.metapod.resendOtp(challengeId);
   }

   /**
    * Verifies the OTP and opens a session. Authorization is "pending" until
    * the first profile load hydrates roles and permissions from Metapod.
    * A first login with a temporary password opens no session: Metapod only
    * returns the one-time token for the forced password change.
    */
   async completeLogin(
      challenge: LoginChallengeState,
      otp: string,
      client: ClientContext
   ): Promise<LoginCompletion> {
      const verification = await this.metapod.verifyOtp(
         challenge.challengeId,
         otp
      );
      if (verification.kind === 'password_change_required') return verification;
      const metapodTokens = verification.tokens;
      const phone = challenge.loginIdentifier;
      const identity: MetapodIdentity = {
         subject: `pending:${phone}`,
         phone,
         roles: [],
         groups: [],
         permissions: []
      };
      const claims = this.tokens.issuePortalClaims(phone, [], []);
      const accessToken = this.tokens.encode(claims);
      const { sessionId } = await this.sessions.saveLogin(
         identity,
         claims,
         metapodTokens,
         accessToken,
         { ...client, portalName: challenge.portalName }
      );
      return {
         kind: 'session',
         session: {
            sessionId,
            accessToken,
            claims,
            refreshExpiresIn: metapodTokens.refreshExpiresIn
         }
      };
   }

   /**
    * Sets the first password after a temporary-password login. Metapod
    * revokes every session of the user, so the user signs in again.
    */
   async setFirstPassword(
      passwordChangeToken: string,
      input: { password: string; passwordConfirmation: string }
   ): Promise<void> {
      if (input.password !== input.passwordConfirmation)
         throw new BadRequestException('password_confirmation_mismatch');
      await this.metapod.setFirstPassword(passwordChangeToken, input.password);
   }

   /**
    * Claims of the session bound to `appAccessToken`, refreshing the
    * Metapod tokens when the access token is about to expire.
    * @throws UnauthorizedException when the session cannot be used.
    */
   async authenticate(
      sessionId: string,
      appAccessToken: string
   ): Promise<AuthenticatedSession> {
      this.tokens.decode(appAccessToken);
      const claims = await this.sessions.claims(sessionId, appAccessToken);
      if (claims) return { claims };
      const rotation = await this.rotate(sessionId, appAccessToken);
      if ('reason' in rotation)
         throw new UnauthorizedException('invalid_session');
      return {
         claims: rotation.claims,
         rotated: {
            accessToken: rotation.accessToken,
            refreshExpiresIn: rotation.refreshExpiresIn
         }
      };
   }

   /** Refreshes Metapod tokens and re-issues the app token, once at a time. */
   rotate(sessionId: string, appAccessToken: string): Promise<SessionRotation> {
      const inFlight = this.rotations[sessionId];
      if (inFlight !== undefined) return inFlight;
      const rotation = this.performRotation(sessionId, appAccessToken).finally(
         () => delete this.rotations[sessionId]
      );
      this.rotations[sessionId] = rotation;
      return rotation;
   }

   /** Finds the session of a portal user who only kept the access cookie. */
   async recoverSessionId(
      user: AuthClaims | undefined,
      appAccessToken: string | undefined
   ): Promise<string | null> {
      if (!appAccessToken || user?.authSource !== 'portal') return null;
      return this.sessions.recoverSessionId(user.phone, appAccessToken);
   }

   /**
    * Loads the Metapod profile under the portal's profile policy and stores
    * the resulting authorization on the session.
    */
   async profile(sessionId: string): Promise<PortalProfile> {
      const metapodToken = await this.metapodToken(sessionId);
      const portalName = await this.sessions.portalName(sessionId);
      if (!portalName) throw new UnauthorizedException('invalid_session');
      const portal = await this.portals.get(portalName);

      const { profile, identity } = await this.metapod.profileResult(
         metapodToken,
         portal.profilePolicy
      );
      const claims = this.tokens.issuePortalClaims(
         identity.phone,
         backendRoles(identity.roles),
         identity.permissions,
         identity.kycLevel
      );
      const accessToken = this.tokens.encode(claims);
      if (
         !(await this.sessions.hydrateAuthorization(
            sessionId,
            identity,
            claims,
            accessToken
         ))
      ) {
         throw new UnauthorizedException('invalid_session');
      }
      return {
         accessToken,
         body: {
            ...profile,
            phone: claims.phone,
            roles: identity.roles,
            capabilities: claims.permissions,
            kyc_level: claims.kycLevel ?? null
         }
      };
   }

   async changePassword(
      sessionId: string,
      input: {
         oldPassword: string;
         newPassword: string;
         newPasswordConfirmation: string;
      }
   ): Promise<void> {
      const metapodToken = await this.metapodToken(sessionId);
      if (input.newPassword !== input.newPasswordConfirmation)
         throw new BadRequestException('password_confirmation_mismatch');
      await this.metapod.changePassword(metapodToken, input);
   }

   async checkCredentials(
      sessionId: string,
      portalName: string,
      input: { username: string; password: string }
   ): Promise<void> {
      if ((await this.sessions.portalName(sessionId)) !== portalName) {
         throw new UnauthorizedException('invalid_session');
      }
      const metapodToken = await this.metapodToken(sessionId);
      await this.metapod.checkCredentials(metapodToken, input);
   }

   /**
    * Revokes the Metapod refresh token and the local session. The local
    * session is revoked even when Metapod rejects the logout.
    */
   async logout(
      sessionId: string | undefined,
      appAccessToken: string | undefined
   ): Promise<void> {
      if (sessionId) {
         const refreshToken = await this.sessions.refreshToken(sessionId);
         try {
            if (refreshToken) await this.metapod.logout(refreshToken);
         } finally {
            await this.sessions.revoke(sessionId, appAccessToken);
         }
      }
   }

   private async metapodToken(sessionId: string): Promise<string> {
      const token = await this.sessions.metapodAccessToken(sessionId);
      if (!token) throw new UnauthorizedException('invalid_session');
      return token;
   }

   private async performRotation(
      sessionId: string,
      appAccessToken: string
   ): Promise<SessionRotation> {
      const current = await this.sessions.claimsForRefresh(
         sessionId,
         appAccessToken
      );
      if (!current) return { ok: false, reason: 'invalid_session' };
      const refreshToken = await this.sessions.refreshToken(sessionId);
      if (!refreshToken) return { ok: false, reason: 'missing_refresh_token' };

      const metapodTokens = await this.metapod.refresh(refreshToken);
      const claims = this.tokens.issuePortalClaims(
         current.phone,
         current.roles,
         current.permissions,
         current.kycLevel
      );
      const accessToken = this.tokens.encode(claims);
      if (
         !(await this.sessions.rotateTokens(
            sessionId,
            metapodTokens,
            accessToken
         ))
      ) {
         return { ok: false, reason: 'invalid_session' };
      }
      return {
         ok: true,
         accessToken,
         claims,
         refreshExpiresIn: metapodTokens.refreshExpiresIn
      };
   }
}
