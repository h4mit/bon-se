/**
 * `verify-otp` result. A first login with a temporary password opens no
 * session; the browser goes on to `first-password`.
 */
export type VerifyOtpResponse =
   { ok: true } | { ok: true; passwordChangeRequired: true; expiresIn: number };
