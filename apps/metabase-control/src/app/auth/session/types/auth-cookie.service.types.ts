export type AuthCookieName =
   | 'mb_access'
   | 'mb_session'
   | 'mb_csrf'
   | 'mb_viewer'
   | 'mb_login_challenge'
   | 'mb_registration_challenge'
   | 'mb_metati_registration'
   | 'mb_password_reset'
   | 'mb_username_forgot'
   | 'mb_password_change';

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
