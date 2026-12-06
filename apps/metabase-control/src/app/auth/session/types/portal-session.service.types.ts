import type { AuthClaims } from '@metabase-workspace/control/contracts';

export interface ClientContext {
   userAgent?: string;
   ipAddress?: string;
}

/** A freshly issued app token for a session, to be set as cookies. */
export interface IssuedSession {
   sessionId: string;
   accessToken: string;
   claims: AuthClaims;
   refreshExpiresIn: number;
}

/**
 * A verified login OTP: an open session, or (first login with a temporary
 * password) the one-time token that only sets the first password.
 */
export type LoginCompletion =
   | { kind: 'session'; session: IssuedSession }
   | {
        kind: 'password_change_required';
        passwordChangeToken: string;
        expiresIn: number;
     };

export interface RotationFailure {
   ok: false;
   reason: 'invalid_session' | 'missing_refresh_token';
}

export type SessionRotation =
   ({ ok: true } & Omit<IssuedSession, 'sessionId'>) | RotationFailure;

export interface AuthenticatedSession {
   claims: AuthClaims;
   /** Set when the Metapod token had to be refreshed to authenticate. */
   rotated?: Omit<IssuedSession, 'sessionId' | 'claims'>;
}

export interface PortalProfile {
   body: Record<string, unknown>;
   accessToken: string;
}
