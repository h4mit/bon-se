import {
   AuthCookieService,
   viewerMarker
} from '../service/auth-cookie.service';
import type { AuthTokenVaultService } from '../service/auth-token-vault.service';
import type { AccessTokenService } from '../../access/service/access-token.service';
import type { AuthClaims } from '@metabase-workspace/control/contracts';
import type { Response } from 'express';

const claims = (overrides: Partial<AuthClaims> = {}): AuthClaims => ({
   authSource: 'portal',
   phone: '09121234567',
   roles: ['customer'],
   permissions: [],
   kycLevel: 'registered',
   exp: 0,
   ...overrides
});

describe('AuthCookieService', () => {
   const vault = {
      encrypt: jest.fn((value: string) => `sealed:${value}`),
      decrypt: jest.fn((value: string) => value.replace(/^sealed:/, ''))
   } as unknown as AuthTokenVaultService;
   const tokens = {
      decode: jest.fn(() => claims())
   } as unknown as AccessTokenService;
   const service = new AuthCookieService(vault, tokens);

   describe('Secure attribute in production', () => {
      const previousEnvironment = process.env.NODE_ENV;
      const secureFor = (hostname: string): unknown => {
         process.env.NODE_ENV = 'production';
         process.env.METABASE_INSECURE_COOKIE_HOSTS = ' IB.example.test, ';
         const cookie = jest.fn();
         new AuthCookieService(vault, tokens).setLoginChallenge(
            { cookie, req: { hostname } } as unknown as Response,
            {
               challengeId: 'challenge-1',
               loginIdentifier: '09121234567',
               portalName: 'metabank'
            }
         );
         return (
            cookie.mock.calls[0] as [string, string, { secure: unknown }]
         )[2].secure;
      };
      afterEach(() => {
         process.env.NODE_ENV = previousEnvironment;
         delete process.env.METABASE_INSECURE_COOKIE_HOSTS;
      });

      it('is off only for a listed host', () => {
         expect(secureFor('ib.example.test')).toBe(false);
         expect(secureFor('app.example.test')).toBe(true);
      });
   });

   it('reads an encrypted login challenge state', () => {
      expect(
         service.loginChallenge({
            mb_login_challenge:
               'sealed:{"challengeId":"challenge-1","loginIdentifier":"09121234567","portalName":"metabank"}'
         })
      ).toEqual({
         challengeId: 'challenge-1',
         loginIdentifier: '09121234567',
         portalName: 'metabank'
      });
   });

   it('sets and clears every authentication cookie as host-only', () => {
      const response = {
         cookie: jest.fn(),
         clearCookie: jest.fn()
      } as unknown as Response;

      service.setCsrf(response, 'csrf');
      service.setLoginChallenge(response, {
         challengeId: 'challenge',
         loginIdentifier: 'user',
         portalName: 'portal'
      });
      service.setRegistrationChallenge(response, 'challenge');
      service.setMetatiRegistrationChallenge(response, 'challenge');
      service.setPasswordResetChallenge(response, 'challenge');
      service.setPasswordResetToken(response, 'reset', 600);
      service.setPasswordChange(
         response,
         { passwordChangeToken: 'change', portalName: 'portal' },
         300
      );
      service.setSession(response, 'access', 'csrf', 'session', 3600);
      service.clearAuth(response);

      const cookieOptions = [
         ...(response.cookie as jest.Mock).mock.calls,
         ...(response.clearCookie as jest.Mock).mock.calls
      ].map(call => call.at(-1) as Record<string, unknown>);

      expect(cookieOptions.length).toBeGreaterThan(0);
      for (const options of cookieOptions) {
         expect(options).not.toHaveProperty('domain');
      }
   });

   it('keeps OTP challenge cookies past the OTP timer so resend still works', () => {
      const response = { cookie: jest.fn() } as unknown as Response;

      service.setLoginChallenge(response, {
         challengeId: 'challenge',
         loginIdentifier: 'user',
         portalName: 'portal'
      });
      service.setRegistrationChallenge(response, 'challenge');
      service.setMetatiRegistrationChallenge(response, 'challenge');
      service.setPasswordResetChallenge(response, 'challenge');

      const maxAges = (response.cookie as jest.Mock).mock.calls.map(
         call => (call[2] as { maxAge?: number }).maxAge
      );
      expect(maxAges).toHaveLength(4);
      for (const maxAge of maxAges) expect(maxAge).toBe(600_000);
   });

   it('seals the forced password change to its path and portal', () => {
      const response = { cookie: jest.fn() } as unknown as Response;

      service.setPasswordChange(
         response,
         { passwordChangeToken: 'change-token', portalName: 'internetbank' },
         300
      );

      const [name, value, options] = (response.cookie as jest.Mock).mock
         .calls[0] as [string, string, Record<string, unknown>];
      expect(name).toBe('mb_password_change');
      expect(options).toMatchObject({
         httpOnly: true,
         path: '/api/auth/portal/first-password',
         maxAge: 300_000
      });
      expect(service.passwordChange({ mb_password_change: value })).toEqual({
         passwordChangeToken: 'change-token',
         portalName: 'internetbank'
      });
   });

   it('rejects a missing or malformed forced password change', () => {
      expect(() => service.passwordChange({})).toThrow(
         'missing_password_change'
      );
      expect(() =>
         service.passwordChange({ mb_password_change: 'sealed:{}' })
      ).toThrow('invalid_password_change');
   });

   it('sets a readable viewer marker with every access token', () => {
      const response = { cookie: jest.fn() } as unknown as Response;

      service.setAccess(response, 'access');

      const calls = (response.cookie as jest.Mock).mock.calls;
      const viewer = calls.find(call => call[0] === 'mb_viewer');
      expect(viewer?.[1]).toMatch(/^[\w-]{22}$/);
      expect(viewer?.[2]).not.toHaveProperty('httpOnly');
   });
});

describe('viewerMarker', () => {
   const key = Buffer.alloc(32, 7);

   it('changes with the KYC level, roles and permissions only', () => {
      const base = viewerMarker(claims(), key);
      expect(viewerMarker(claims({ exp: 123 }), key)).toBe(base);
      expect(viewerMarker(claims({ roles: ['customer'] }), key)).toBe(base);
      expect(viewerMarker(claims({ kycLevel: 'verified' }), key)).not.toBe(
         base
      );
      expect(viewerMarker(claims({ roles: ['agent'] }), key)).not.toBe(base);
      expect(viewerMarker(claims({ permissions: ['x'] }), key)).not.toBe(base);
   });

   it('cannot be recomputed without the server key', () => {
      const marker = viewerMarker(claims(), key);
      expect(marker).not.toContain('0912');
      expect(viewerMarker(claims(), Buffer.alloc(32, 8))).not.toBe(marker);
   });
});
