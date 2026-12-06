import type { MetapodTokenSet } from '@metabase-workspace/control/contracts';

export type MetapodPayload = Record<string, unknown>;

export interface MetapodChallenge {
   challengeId: string;
   expiresIn: number;
   otpLength: number;
}

export interface MetapodPasswordResetToken {
   resetToken: string;
   expiresIn: number;
}

export interface MetapodUsernameChallenge extends MetapodChallenge {
   resendAfter: number;
}

/**
 * Outcome of a login OTP: either the token set, or (first login with a
 * temporary password) a one-time token that only sets the first password.
 */
export type MetapodLoginVerification =
   | { kind: 'tokens'; tokens: MetapodTokenSet }
   | {
        kind: 'password_change_required';
        passwordChangeToken: string;
        expiresIn: number;
     };
