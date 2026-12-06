import type { KeycloakTokenSet } from '@bon3/control-contracts';

export type KeycloakPayload = Record<string, unknown>;

export interface KeycloakChallenge {
   challengeId: string;
   expiresIn: number;
   otpLength: number;
}

export interface KeycloakPasswordResetToken {
   resetToken: string;
   expiresIn: number;
}

export interface KeycloakUsernameChallenge extends KeycloakChallenge {
   resendAfter: number;
}

/**
 * Outcome of a login OTP: either the token set, or (first login with a
 * temporary password) a one-time token that only sets the first password.
 */
export type KeycloakLoginVerification =
   | {
        kind: 'tokens';
        tokens: KeycloakTokenSet;
        subject: string;
        phone: string;
     }
   | {
        kind: 'password_change_required';
        passwordChangeToken: string;
        expiresIn: number;
     };
