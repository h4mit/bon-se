import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { PortalCatalogService } from '../../../portal/catalog/service/portal-catalog.service';
import type { ControlUserService } from '../../control-users/service/control-user.service';
import type { MetapodAuthClient } from '../../integration/metapod/client/metapod-auth.client';
import type { AuthCookieService } from '../../session/service/auth-cookie.service';
import type { PortalSessionRepository } from '../../session/repository/portal-session.repository';
import { PortalSessionService } from '../../session/service/portal-session.service';
import type { AccessTokenService } from '../service/access-token.service';
import { AuthGuard } from '../guard/auth.guard';

describe('AuthGuard', () => {
   const reflector = {
      getAllAndOverride: jest.fn()
   } as unknown as jest.Mocked<Reflector>;
   const tokens = {
      decode: jest.fn(),
      issuePortalClaims: jest.fn(),
      encode: jest.fn()
   } as unknown as jest.Mocked<AccessTokenService>;
   const metapod = {
      refresh: jest.fn()
   } as unknown as jest.Mocked<MetapodAuthClient>;
   const sessions = {
      claims: jest.fn(),
      claimsForRefresh: jest.fn(),
      refreshToken: jest.fn(),
      rotateTokens: jest.fn()
   } as unknown as jest.Mocked<PortalSessionRepository>;
   const controlUsers = {
      authoritativeClaims: jest.fn()
   } as unknown as jest.Mocked<ControlUserService>;
   const cookies = {
      setSession: jest.fn(),
      newCsrfToken: jest.fn()
   } as unknown as jest.Mocked<AuthCookieService>;
   const request = {
      headers: {},
      cookies: {},
      path: '/portal/config'
   };
   const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
         getRequest: () => request,
         getResponse: () => ({})
      })
   } as unknown as ExecutionContext;
   const guard = new AuthGuard(
      reflector,
      tokens,
      new PortalSessionService(
         metapod,
         sessions,
         tokens,
         {} as PortalCatalogService
      ),
      controlUsers,
      cookies
   );

   beforeEach(() => {
      jest.clearAllMocks();
      request.headers = {};
      request.cookies = {};
      request.path = '/portal/config';
   });

   it('reloads control permissions from the database', async () => {
      reflector.getAllAndOverride.mockReturnValue(false);
      request.path = '/admin/control-users';
      request.cookies = { mb_access: 'valid-token' };
      tokens.decode.mockReturnValue({
         authSource: 'control',
         phone: '09121234567'
      } as never);
      controlUsers.authoritativeClaims.mockResolvedValue({
         authSource: 'control',
         subject: '507f1f77bcf86cd799439011',
         phone: '09121234567',
         roles: ['admin'],
         permissions: ['users.read'],
         exp: 123
      });

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(controlUsers.authoritativeClaims).toHaveBeenCalledWith(
         '09121234567'
      );
      expect(request).toHaveProperty('user.permissions', ['users.read']);
      expect(request).toHaveProperty(
         'user.subject',
         '507f1f77bcf86cd799439011'
      );
   });

   it('allows a public endpoint even when a stale cookie is present', async () => {
      reflector.getAllAndOverride.mockReturnValue(true);
      request.cookies = { mb_access: 'stale-token' };
      tokens.decode.mockImplementation(() => {
         throw new Error('stale token');
      });

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(tokens.decode).toHaveBeenCalledWith('stale-token');
      expect((request as { user?: unknown }).user).toBeUndefined();
   });

   it('authenticates a protected endpoint from its access cookie', async () => {
      reflector.getAllAndOverride.mockReturnValue(false);
      request.cookies = { mb_access: 'valid-token' };
      tokens.decode.mockReturnValue({ phone: 'admin' } as never);

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(tokens.decode).toHaveBeenCalledWith('valid-token');
      expect(request).toHaveProperty('user.phone', 'admin');
   });

   it('prefers an opaque backend session over browser access tokens', async () => {
      reflector.getAllAndOverride.mockReturnValue(false);
      request.cookies = {
         mb_session: 'session-id',
         mb_access: 'internal-token'
      };
      tokens.decode.mockReturnValue({ phone: '09121234567' } as never);
      sessions.claims.mockResolvedValue({
         phone: '09121234567',
         roles: ['viewer'],
         permissions: ['pages.read'],
         exp: 123
      });

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(sessions.claims).toHaveBeenCalledWith(
         'session-id',
         'internal-token'
      );
      expect(tokens.decode).toHaveBeenCalledWith('internal-token');
   });

   it('refreshes an expired Metapod access token before a protected request', async () => {
      reflector.getAllAndOverride.mockReturnValue(false);
      request.cookies = {
         mb_session: 'session-id',
         mb_access: 'expired-internal-token'
      };
      tokens.decode.mockReturnValue({ phone: '09121234567' } as never);
      sessions.claims.mockResolvedValue(null);
      sessions.claimsForRefresh.mockResolvedValue({
         authSource: 'portal',
         phone: '09121234567',
         roles: ['viewer'],
         permissions: ['pages.read'],
         exp: 123
      });
      sessions.refreshToken.mockResolvedValue('refresh-token');
      metapod.refresh.mockResolvedValue({
         accessToken: 'fresh-metapod-token',
         refreshToken: 'rotated-refresh-token',
         expiresIn: 120,
         refreshExpiresIn: 1800
      } as never);
      tokens.issuePortalClaims.mockReturnValue({
         phone: '09121234567'
      } as never);
      tokens.encode.mockReturnValue('fresh-internal-token');
      sessions.rotateTokens.mockResolvedValue(true);
      cookies.newCsrfToken.mockReturnValue('new-csrf-token');

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(metapod.refresh).toHaveBeenCalledWith('refresh-token');
      expect(sessions.rotateTokens).toHaveBeenCalledWith(
         'session-id',
         expect.objectContaining({ accessToken: 'fresh-metapod-token' }),
         'fresh-internal-token'
      );
      expect(cookies.setSession).toHaveBeenCalledWith(
         expect.anything(),
         'fresh-internal-token',
         'new-csrf-token',
         'session-id',
         1800
      );
      expect(request).toHaveProperty('user.phone', '09121234567');
      expect(request.cookies).toHaveProperty(
         'mb_access',
         'fresh-internal-token'
      );
   });
});
