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
import type { AuthClaims, KeycloakIdentity } from '@bon3/control-contracts';
import { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import { AccessTokenService } from '../../access/service/access-token.service';
import { backendRoles } from '../../access/policy/auth-roles';
import {
   type KeycloakChallenge,
   KeycloakAuthClient
} from '../../integration/keycloak/client/keycloak-auth.client';
import type { LoginChallengeState } from '../types/auth-cookie.service.types';
import { PortalSessionRepository } from '../repository/portal-session.repository';

/**
 * Portal sign-in through Keycloak and the server-held session behind it: the
 * browser only ever holds the app token and an opaque session id, while
 * Keycloak tokens stay encrypted in the session store.
 */
@Injectable()
export class PortalSessionService {
   /** In-flight rotations, so concurrent requests refresh a session once. */
   private readonly rotations: Record<
      string,
      Promise<SessionRotation> | undefined
   > = {};

   constructor(
      private readonly keycloak: KeycloakAuthClient,
      private readonly sessions: PortalSessionRepository,
      private readonly tokens: AccessTokenService,
      private readonly portals: PortalCatalogService
   ) {}

   startLogin(
      project: string,
      credentials: { username: string; password: string }
   ): Promise<KeycloakChallenge> {
      return this.keycloak.startLogin(project, credentials);
   }

   resendOtp(challengeId: string): Promise<void> {
      return this.keycloak.resendOtp(challengeId);
   }

   /**
    * Verifies the OTP and opens a session. Authorization is "pending" until
    * the first profile load hydrates roles and permissions from Keycloak.
    * A first login with a temporary password opens no session: Keycloak only
    * returns the one-time token for the forced password change.
    */
   async completeLogin(
      challenge: LoginChallengeState,
      otp: string,
      client: ClientContext
   ): Promise<LoginCompletion> {
      const verification = await this.keycloak.verifyOtp(
         challenge.challengeId,
         otp
      );
      if (verification.kind === 'password_change_required') return verification;
      const keycloakTokens = verification.tokens;
      const { subject, phone } = verification;
      const identity: KeycloakIdentity = {
         subject,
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
         keycloakTokens,
         accessToken,
         { ...client, portalName: challenge.portalName }
      );
      return {
         kind: 'session',
         session: {
            sessionId,
            accessToken,
            claims,
            refreshExpiresIn: keycloakTokens.refreshExpiresIn
         }
      };
   }

   /**
    * Sets the first password after a temporary-password login. Keycloak
    * revokes every session of the user, so the user signs in again.
    */
   async setFirstPassword(
      passwordChangeToken: string,
      input: { password: string; passwordConfirmation: string }
   ): Promise<void> {
      if (input.password !== input.passwordConfirmation)
         throw new BadRequestException('password_confirmation_mismatch');
      await this.keycloak.setFirstPassword(passwordChangeToken, input.password);
   }

   /**
    * Claims of the session bound to `appAccessToken`, refreshing the
    * Keycloak tokens when the access token is about to expire.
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

   /** Refreshes Keycloak tokens and re-issues the app token, once at a time. */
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
    * Loads the Keycloak profile under the portal's profile policy and stores
    * the resulting authorization on the session.
    */
   async profile(sessionId: string): Promise<PortalProfile> {
      const providerToken = await this.providerToken(sessionId);
      const portalName = await this.sessions.portalName(sessionId);
      if (!portalName) throw new UnauthorizedException('invalid_session');
      const portal = await this.portals.get(portalName);

      const { profile, identity } = await this.keycloak.profileResult(
         providerToken,
         portal.profilePolicy
      );
      const claims = this.tokens.issuePortalClaims(
         identity.phone,
         backendRoles(identity.roles),
         identity.permissions,
         identity.kycLevel
      );
      const accessToken = this.tokens.encode(claims, sessionId);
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
            portalName,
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
      const providerToken = await this.providerToken(sessionId);
      if (input.newPassword !== input.newPasswordConfirmation)
         throw new BadRequestException('password_confirmation_mismatch');
      await this.keycloak.changePassword(providerToken, input);
   }

   async checkCredentials(
      sessionId: string,
      portalName: string,
      input: { username: string; password: string }
   ): Promise<void> {
      if ((await this.sessions.portalName(sessionId)) !== portalName) {
         throw new UnauthorizedException('invalid_session');
      }
      const providerToken = await this.providerToken(sessionId);
      await this.keycloak.checkCredentials(providerToken, input);
   }

   /**
    * Revokes the Keycloak refresh token and the local session. The local
    * session is revoked even when Keycloak rejects the logout.
    */
   async logout(
      sessionId: string | undefined,
      appAccessToken: string | undefined
   ): Promise<void> {
      if (sessionId) {
         const refreshToken = await this.sessions.refreshToken(sessionId);
         try {
            if (refreshToken) await this.keycloak.logout(refreshToken);
         } finally {
            await this.sessions.revoke(sessionId, appAccessToken);
         }
      }
   }

   async logoutFromPortal(
      sessionId: string,
      appAccessToken: string,
      portalName: string
   ): Promise<void> {
      const refreshToken = await this.sessions.refreshToken(sessionId);
      if (!(await this.sessions.revoke(sessionId, appAccessToken, portalName)))
         throw new UnauthorizedException('invalid_session');
      if (refreshToken) await this.keycloak.logout(refreshToken);
   }

   private async providerToken(sessionId: string): Promise<string> {
      const token = await this.sessions.keycloakAccessToken(sessionId);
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

      const keycloakTokens = await this.keycloak.refresh(refreshToken);
      const claims = this.tokens.issuePortalClaims(
         current.phone,
         current.roles,
         current.permissions,
         current.kycLevel
      );
      const accessToken = this.tokens.encode(claims, sessionId);
      if (
         !(await this.sessions.rotateTokens(
            sessionId,
            keycloakTokens,
            accessToken
         ))
      ) {
         return { ok: false, reason: 'invalid_session' };
      }
      return {
         ok: true,
         accessToken,
         claims,
         refreshExpiresIn: keycloakTokens.refreshExpiresIn
      };
   }
}
