import type {
   AuthCookieName,
   AuthCookies,
   LoginChallengeState,
   PasswordChangeState
} from '../types/auth-cookie.service.types';
import {
   ACCESS_TOKEN_TTL_SECONDS,
   AccessTokenService
} from '../../access/service/access-token.service';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Response } from 'express';
import { createHmac, hkdfSync, randomBytes } from 'node:crypto';
import type { AuthClaims } from '@bon3/control-contracts';
import { AuthTokenVaultService } from './auth-token-vault.service';
import {
   optionalEnvironmentVariable,
   requiredEnvironmentVariable
} from '../../../../config/environment-variable';

// Challenge expiry is enforced by Keycloak; the cookie only carries the id.
/**
 * OTP challenge cookies outlive the OTP itself: the widget offers "resend"
 * only after the OTP timer ends, and Keycloak decides whether the challenge is
 * still valid. Tying the cookie to the OTP lifetime made every resend fail.
 */
const OTP_CHALLENGE_COOKIE_MAX_AGE_SECONDS = 600;
const PARTNER_REGISTRATION_PATH = '/api/auth/portal/partner/register';
const PASSWORD_CHANGE_PATH = '/api/auth/portal/first-password';
const USERNAME_FORGOT_PATH = '/api/auth/portal/username/forgot';

@Injectable()
export class AuthCookieService {
   /** Temporary: hosts still served over HTTP, where browsers drop Secure cookies. */
   private readonly insecureHosts = (
      optionalEnvironmentVariable('BON3_INSECURE_COOKIE_HOSTS') ?? ''
   )
      .split(',')
      .map(host => host.trim().toLowerCase())
      .filter(Boolean);
   /** Dedicated key, so the readable marker cannot be reversed offline. */
   private readonly viewerKey = Buffer.from(
      hkdfSync(
         'sha256',
         requiredEnvironmentVariable('BON3_AUTH_SECRET'),
         'bon3-control',
         'viewer-marker',
         32
      )
   );

   constructor(
      private readonly tokenVault: AuthTokenVaultService,
      private readonly tokens: AccessTokenService
   ) {}

   preventCaching(res: Response): void {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Pragma', 'no-cache');
   }

   newCsrfToken(): string {
      return randomBytes(32).toString('base64url');
   }

   setCsrf(res: Response, csrf = this.newCsrfToken()): string {
      res.cookie('b3_csrf', csrf, {
         sameSite: 'lax',
         secure: this.isSecure(res),
         path: '/'
      });
      return csrf;
   }

   setLoginChallenge(res: Response, state: LoginChallengeState): void {
      this.setSealedCookie(
         res,
         'b3_login_challenge',
         this.tokenVault.encrypt(JSON.stringify(state)),
         '/',
         OTP_CHALLENGE_COOKIE_MAX_AGE_SECONDS
      );
   }

   loginChallenge(cookies: AuthCookies | undefined): LoginChallengeState {
      const sealed = cookies?.b3_login_challenge;
      if (!sealed) throw new UnauthorizedException('missing_login_challenge');
      try {
         const state = JSON.parse(
            this.tokenVault.decrypt(sealed)
         ) as Partial<LoginChallengeState>;
         if (
            typeof state.challengeId !== 'string' ||
            typeof state.loginIdentifier !== 'string' ||
            typeof state.portalName !== 'string'
         )
            throw new Error('invalid_login_challenge_state');
         return {
            challengeId: state.challengeId,
            loginIdentifier: state.loginIdentifier,
            portalName: state.portalName
         };
      } catch {
         throw new UnauthorizedException('invalid_login_challenge');
      }
   }

   clearLoginChallenge(res: Response): void {
      this.clearSealedCookie(res, 'b3_login_challenge', '/');
   }

   setRegistrationChallenge(res: Response, challengeId: string): void {
      this.setSealedCookie(
         res,
         'b3_registration_challenge',
         this.tokenVault.encrypt(challengeId),
         '/api/auth/portal/register',
         OTP_CHALLENGE_COOKIE_MAX_AGE_SECONDS
      );
   }

   registrationChallenge(cookies: AuthCookies | undefined): string {
      return this.decryptCookie(
         cookies?.b3_registration_challenge,
         'missing_registration_challenge',
         'invalid_registration_challenge'
      );
   }

   clearRegistrationChallenge(res: Response): void {
      this.clearSealedCookie(
         res,
         'b3_registration_challenge',
         '/api/auth/portal/register'
      );
   }

   setPartnerRegistrationChallenge(res: Response, challengeId: string): void {
      this.setSealedCookie(
         res,
         'b3_partner_registration',
         this.tokenVault.encrypt(challengeId),
         PARTNER_REGISTRATION_PATH,
         OTP_CHALLENGE_COOKIE_MAX_AGE_SECONDS
      );
   }

   partnerRegistrationChallenge(cookies: AuthCookies | undefined): string {
      return this.decryptCookie(
         cookies?.b3_partner_registration,
         'missing_partner_registration_challenge',
         'invalid_partner_registration_challenge'
      );
   }

   clearPartnerRegistrationChallenge(res: Response): void {
      this.clearSealedCookie(
         res,
         'b3_partner_registration',
         PARTNER_REGISTRATION_PATH
      );
   }

   setPasswordResetChallenge(res: Response, challengeId: string): void {
      this.setSealedCookie(
         res,
         'b3_password_reset',
         this.tokenVault.encrypt(`challenge:${challengeId}`),
         '/api/auth/portal/password-reset',
         OTP_CHALLENGE_COOKIE_MAX_AGE_SECONDS
      );
   }

   setUsernameForgot(
      res: Response,
      challengeId: string,
      expiresIn: number
   ): void {
      this.setSealedCookie(
         res,
         'b3_username_forgot',
         this.tokenVault.encrypt(challengeId),
         USERNAME_FORGOT_PATH,
         expiresIn
      );
   }

   usernameForgotChallenge(cookies: AuthCookies | undefined): string {
      return this.decryptCookie(
         cookies?.b3_username_forgot,
         'missing_username_forgot_challenge',
         'invalid_username_forgot_challenge'
      );
   }

   clearUsernameForgot(res: Response): void {
      this.clearSealedCookie(res, 'b3_username_forgot', USERNAME_FORGOT_PATH);
   }

   setPasswordResetToken(
      res: Response,
      resetToken: string,
      maxAgeSeconds: number
   ): void {
      this.setSealedCookie(
         res,
         'b3_password_reset',
         this.tokenVault.encrypt(`reset:${resetToken}`),
         '/api/auth/portal/password-reset',
         Math.min(Math.max(maxAgeSeconds, 1), 600)
      );
   }

   passwordResetState(
      cookies: AuthCookies | undefined,
      expected: 'challenge' | 'reset'
   ): string {
      const state = this.decryptCookie(
         cookies?.b3_password_reset,
         'missing_password_reset_challenge',
         'invalid_password_reset_challenge'
      );
      const prefix = `${expected}:`;
      if (!state.startsWith(prefix))
         throw new UnauthorizedException('invalid_password_reset_challenge');
      return state.slice(prefix.length);
   }

   clearPasswordReset(res: Response): void {
      this.clearSealedCookie(
         res,
         'b3_password_reset',
         '/api/auth/portal/password-reset'
      );
   }

   setPasswordChange(
      res: Response,
      state: PasswordChangeState,
      maxAgeSeconds: number
   ): void {
      this.setSealedCookie(
         res,
         'b3_password_change',
         this.tokenVault.encrypt(JSON.stringify(state)),
         PASSWORD_CHANGE_PATH,
         Math.min(Math.max(maxAgeSeconds, 1), 600)
      );
   }

   passwordChange(cookies: AuthCookies | undefined): PasswordChangeState {
      const sealed = this.decryptCookie(
         cookies?.b3_password_change,
         'missing_password_change',
         'invalid_password_change'
      );
      try {
         const state = JSON.parse(sealed) as Partial<PasswordChangeState>;
         if (
            typeof state.passwordChangeToken !== 'string' ||
            typeof state.portalName !== 'string'
         )
            throw new Error('invalid_password_change_state');
         return {
            passwordChangeToken: state.passwordChangeToken,
            portalName: state.portalName
         };
      } catch {
         throw new UnauthorizedException('invalid_password_change');
      }
   }

   clearPasswordChange(res: Response): void {
      this.clearSealedCookie(res, 'b3_password_change', PASSWORD_CHANGE_PATH);
   }

   setSession(
      res: Response,
      accessToken: string,
      csrf: string,
      sessionId: string,
      maxAgeSeconds: number
   ): void {
      this.setAccess(res, accessToken);
      res.cookie('b3_session', sessionId, {
         httpOnly: true,
         sameSite: 'lax',
         secure: this.isSecure(res),
         path: '/',
         maxAge: Math.max(maxAgeSeconds, 1) * 1000
      });
      res.cookie('b3_csrf', csrf, {
         sameSite: 'lax',
         secure: this.isSecure(res),
         path: '/',
         maxAge: Math.max(maxAgeSeconds, 1) * 1000
      });
   }

   setAccess(res: Response, accessToken: string): void {
      res.cookie('b3_access', accessToken, {
         httpOnly: true,
         sameSite: 'lax',
         secure: this.isSecure(res),
         path: '/',
         maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000
      });
      const claims = this.tokens.decode(accessToken);
      res.cookie('b3_viewer', viewerMarker(claims, this.viewerKey), {
         sameSite: 'lax',
         secure: this.isSecure(res),
         path: '/',
         maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000
      });
   }

   clearAuth(res: Response): void {
      const options = {
         httpOnly: true,
         sameSite: 'lax' as const,
         secure: this.isSecure(res),
         path: '/'
      };
      res.clearCookie('b3_access', options);
      res.clearCookie('b3_session', options);
      res.clearCookie('b3_csrf', {
         sameSite: 'lax',
         secure: this.isSecure(res),
         path: '/'
      });
      res.clearCookie('b3_viewer', {
         sameSite: 'lax',
         secure: this.isSecure(res),
         path: '/'
      });
      this.clearLoginChallenge(res);
      this.clearRegistrationChallenge(res);
      this.clearPartnerRegistrationChallenge(res);
      this.clearPasswordReset(res);
      this.clearUsernameForgot(res);
      this.clearPasswordChange(res);
   }

   private isSecure(res: Response): boolean {
      return (
         process.env.NODE_ENV === 'production' &&
         !this.insecureHosts.includes(res.req.hostname)
      );
   }

   private setSealedCookie(
      res: Response,
      name: AuthCookieName,
      value: string,
      path: string,
      maxAgeSeconds: number
   ): void {
      res.cookie(name, value, {
         httpOnly: true,
         sameSite: 'lax',
         secure: this.isSecure(res),
         path,
         maxAge: maxAgeSeconds * 1000
      });
   }

   private clearSealedCookie(
      res: Response,
      name: AuthCookieName,
      path: string
   ): void {
      res.clearCookie(name, {
         httpOnly: true,
         sameSite: 'lax',
         secure: this.isSecure(res),
         path
      });
   }

   private decryptCookie(
      sealed: string | undefined,
      missingCode: string,
      invalidCode: string
   ): string {
      if (!sealed) throw new UnauthorizedException(missingCode);
      try {
         return this.tokenVault.decrypt(sealed);
      } catch {
         throw new UnauthorizedException(invalidCode);
      }
   }
}

/**
 * Readable fingerprint of what the BFF filters per user (identity, roles,
 * permissions, KYC level). It changes whenever a reissued access token grants
 * something else, e.g. after a KYC upgrade, so the portal can reload its
 * per-user data without polling. It is an HMAC under a server-only key: the
 * phone number space is small, so a plain hash could be reversed offline. It
 * carries no authority; the server never reads it.
 */
export function viewerMarker(claims: AuthClaims, key: Buffer): string {
   const fingerprint = [
      claims.authSource ?? '',
      claims.phone,
      claims.kycLevel ?? '',
      [...claims.roles].sort().join(','),
      [...claims.permissions].sort().join(',')
   ].join('|');
   return createHmac('sha256', key)
      .update(fingerprint)
      .digest('base64url')
      .slice(0, 22);
}
