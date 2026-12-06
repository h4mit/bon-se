export type AuthCookieName =
   | 'b3_access'
   | 'b3_session'
   | 'b3_csrf'
   | 'b3_viewer'
   | 'b3_login_challenge'
   | 'b3_registration_challenge'
   | 'b3_partner_registration'
   | 'b3_password_reset'
   | 'b3_username_forgot'
   | 'b3_password_change';

export type AuthCookies = Partial<Record<AuthCookieName, string>>;

export interface LoginChallengeState {
   challengeId: string;
   loginIdentifier: string;
   portalName: string;
}

/** A forced first-password change, bound to the portal that started it. */
export interface PasswordChangeState {
   passwordChangeToken: string;
   portalName: string;
}
