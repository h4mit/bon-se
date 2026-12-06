import type {
   PortalLoginContext,
   PortalSessionOwner
} from '../types/portal-session.repository.types';
import type { Types } from 'mongoose';
import type {
   AuthClaims,
   KeycloakIdentity,
   KeycloakTokenSet
} from '@bon3/control-contracts';

/**
 * Server-held portal sessions and the users they belong to. Keycloak tokens
 * are stored encrypted and app access tokens only as digests; a session is
 * "live" while its Keycloak access token is not about to expire.
 */
export abstract class PortalSessionRepository {
   /** Upserts the user and opens (or re-opens) a session for them. */
   abstract saveLogin(
      identity: KeycloakIdentity,
      claims: AuthClaims,
      tokens: KeycloakTokenSet,
      appAccessToken: string,
      context: PortalLoginContext
   ): Promise<{ userId: Types.ObjectId; sessionId: string }>;

   /**
    * The decrypted Keycloak access token of a live session. With an app
    * token, the session must also be bound to it and fully authorized.
    */
   abstract keycloakAccessToken(
      sessionId: string,
      appAccessToken?: string
   ): Promise<string | null>;

   /** The live session of `phone` bound to this app access token. */
   abstract recoverSessionId(
      phone: string,
      appAccessToken: string
   ): Promise<string | null>;

   abstract portalName(sessionId: string): Promise<string | null>;

   /** With an app token, requires a live, token-bound, hydrated session. */
   abstract owner(
      sessionId: string,
      appAccessToken?: string
   ): Promise<PortalSessionOwner | null>;

   /** Claims of a live session bound to this app access token. */
   abstract claims(
      sessionId: string,
      appAccessToken: string
   ): Promise<AuthClaims | null>;

   /** Stores the authoritative identity and rebinds the app access token. */
   abstract hydrateAuthorization(
      sessionId: string,
      identity: KeycloakIdentity,
      claims: AuthClaims,
      appAccessToken: string
   ): Promise<boolean>;

   /** The decrypted refresh token while it has not expired. */
   abstract refreshToken(sessionId: string): Promise<string | null>;

   /** Claims allowed to be re-issued on refresh, valid until refresh expiry. */
   abstract claimsForRefresh(
      sessionId: string,
      appAccessToken: string
   ): Promise<AuthClaims | null>;

   abstract rotateTokens(
      sessionId: string,
      tokens: KeycloakTokenSet,
      appAccessToken: string
   ): Promise<boolean>;

   /** With an app token, only the session bound to it is revoked. */
   abstract revoke(
      sessionId: string,
      appAccessToken?: string,
      portalName?: string
   ): Promise<boolean>;
}
