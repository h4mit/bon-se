import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AccessTokenService } from '../src/app/auth/access/service/access-token.service';
import { ControlUserService } from '../src/app/auth/control-users/service/control-user.service';
import { PortalPasswordResetController } from '../src/app/auth/portal-accounts/controller/portal-password-reset.controller';
import { PortalRegistrationController } from '../src/app/auth/portal-accounts/controller/portal-registration.controller';
import { PortalAccountService } from '../src/app/auth/portal-accounts/service/portal-account.service';
import { ControlAuthController } from '../src/app/auth/session/controller/control-auth.controller';
import { PortalAuthController } from '../src/app/auth/session/controller/portal-auth.controller';
import { PortalProjectPipe } from '../src/app/auth/session/pipe/portal-project.pipe';
import { AuthCookieService } from '../src/app/auth/session/service/auth-cookie.service';
import { AuthTokenVaultService } from '../src/app/auth/session/service/auth-token-vault.service';
import { PortalSessionService } from '../src/app/auth/session/service/portal-session.service';
import { ErrorLogRepository } from '../src/app/observability/repository/error-log.repository';
import { PortalConfigController } from '../src/app/portal/catalog/controller/portal-config.controller';
import { PortalRuntimeConfigService } from '../src/app/portal/catalog/service/portal-runtime-config.service';
import { PortalPageController } from '../src/app/portal/pages/controller/portal-page.controller';
import { PortalLayoutRepository } from '../src/app/portal/pages/repository/portal-layout.repository';
import { PagePreviewTokenService } from '../src/app/portal/pages/service/page-preview-token.service';
import { PortalLayoutService } from '../src/app/portal/pages/service/portal-layout.service';
import { PortalRouterController } from '../src/app/portal/routing/controller/portal.router.controller';
import { RouteMetaRepository } from '../src/app/portal/routing/repository/route-meta.repository';
import { RenderCacheRepository } from '../src/app/service-registry/repository/render-cache.repository';

const AUTH_SECRET = 'e2e-auth-secret-at-least-32-characters';

/**
 * HTTP contract of the critical portal flows: real controllers, pipes, cookie
 * sealing, JWT signing and the strict global ValidationPipe; only the use-case
 * services and repositories behind them are replaced.
 */
describe('critical portal flows (HTTP e2e)', () => {
   let app: INestApplication;

   const controlUsers = {
      authenticate: jest.fn().mockResolvedValue({
         claims: {
            authSource: 'control',
            phone: '09120000002',
            roles: ['viewer'],
            permissions: ['pages.read'],
            exp: Math.floor(Date.now() / 1000) + 3600
         },
         mustChangePassword: false
      })
   };
   const sessions = {
      startLogin: jest.fn().mockResolvedValue({
         challengeId: 'login-challenge',
         expiresIn: 120,
         otpLength: 5
      }),
      completeLogin: jest.fn().mockImplementation(() =>
         Promise.resolve({
            kind: 'session',
            session: {
               sessionId: 'session-1',
               accessToken: app
                  .get(AccessTokenService)
                  .encode(
                     app
                        .get(AccessTokenService)
                        .issuePortalClaims(
                           '09121234567',
                           ['customer'],
                           ['pages.read']
                        )
                  ),
               claims: {
                  phone: '09121234567',
                  roles: ['customer'],
                  permissions: ['pages.read']
               },
               refreshExpiresIn: 1800
            }
         })
      )
   };
   const accounts = {
      startRegistration: jest.fn().mockResolvedValue({
         challengeId: 'registration-challenge',
         expiresIn: 120,
         otpLength: 5
      }),
      verifyRegistration: jest.fn().mockResolvedValue(undefined),
      startPasswordReset: jest.fn().mockResolvedValue({
         challengeId: 'password-challenge',
         expiresIn: 120,
         otpLength: 5
      }),
      verifyPasswordReset: jest
         .fn()
         .mockResolvedValue({ resetToken: 'reset-token', expiresIn: 300 }),
      completePasswordReset: jest.fn().mockResolvedValue(undefined)
   };
   const runtime = {
      runtimeConfig: jest.fn().mockResolvedValue({
         tenantId: 'bon3',
         locale: 'fa',
         kycEnabled: true
      })
   };
   const layouts = {
      routes: jest.fn().mockResolvedValue(['/bon3/dashboard']),
      menuItems: jest.fn().mockResolvedValue([
         {
            key: 'dashboard',
            route: 'dashboard',
            label: 'خانه',
            order: 1
         }
      ]),
      resolveRendered: jest.fn().mockResolvedValue({
         page: {
            pageName: 'dashboard',
            schema: { layout: 'bon3', sections: [] }
         }
      })
   };
   const errors = { log: jest.fn().mockResolvedValue(undefined) };

   beforeAll(async () => {
      process.env.BON3_AUTH_SECRET = AUTH_SECRET;
      process.env.BON3_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString(
         'base64'
      );
      const module = await Test.createTestingModule({
         imports: [
            JwtModule.register({
               secret: AUTH_SECRET,
               signOptions: { algorithm: 'HS256' }
            })
         ],
         controllers: [
            ControlAuthController,
            PortalAuthController,
            PortalRegistrationController,
            PortalPasswordResetController,
            PortalConfigController,
            PortalPageController,
            PortalRouterController
         ],
         providers: [
            AccessTokenService,
            AuthCookieService,
            AuthTokenVaultService,
            PortalProjectPipe,
            PagePreviewTokenService,
            { provide: ControlUserService, useValue: controlUsers },
            { provide: PortalSessionService, useValue: sessions },
            { provide: PortalAccountService, useValue: accounts },
            { provide: PortalRuntimeConfigService, useValue: runtime },
            { provide: PortalLayoutRepository, useValue: layouts },
            { provide: PortalLayoutService, useValue: {} },
            { provide: ErrorLogRepository, useValue: errors },
            { provide: RouteMetaRepository, useValue: { list: jest.fn() } },
            { provide: RenderCacheRepository, useValue: {} }
         ]
      }).compile();
      app = module.createNestApplication();
      app.use(cookieParser());
      app.useGlobalPipes(
         new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            forbidUnknownValues: true,
            transform: true
         })
      );
      app.setGlobalPrefix('api');
      await app.listen(0, '127.0.0.1');
   });

   afterAll(async () => {
      await app.close();
      delete process.env.BON3_AUTH_SECRET;
      delete process.env.BON3_TOKEN_ENCRYPTION_KEY;
   });

   beforeEach(() => jest.clearAllMocks());

   it('authenticates the internal control account without an OTP challenge', async () => {
      const response = await request(app.getHttpServer())
         .post('/api/auth/control/login')
         .send({ phone: '09120000002', password: 'ViewerPassword123!' })
         .expect(201);

      expect(response.body).toMatchObject({
         phone: '09120000002',
         roles: ['viewer'],
         permissions: ['pages.read'],
         mustChangePassword: false
      });
      expect(response.body).not.toHaveProperty('accessToken');
      expect(response.body).not.toHaveProperty('requiresOtp');
      expect(String(response.headers['set-cookie'])).toContain('b3_access=');
      expect(sessions.startLogin).not.toHaveBeenCalled();
   });

   it('keeps the login challenge server-side and verifies OTP from its sealed cookie', async () => {
      const agent = request.agent(app.getHttpServer());
      const started = await agent
         .post('/api/auth/portal/start')
         .set('X-Bon3-Portal', 'bon3')
         .send({ username: '09121234567', password: 'SafePassword1!' })
         .expect(201);

      expect(started.body).toEqual({ expiresIn: 120, otpLength: 5 });
      expect(JSON.stringify(started.body)).not.toContain('challenge');
      expect(String(started.headers['set-cookie'])).toContain(
         'b3_login_challenge='
      );
      expect(sessions.startLogin).toHaveBeenCalledWith('bon3', {
         username: '09121234567',
         password: 'SafePassword1!'
      });

      const verified = await agent
         .post('/api/auth/portal/verify-otp')
         .send({ otp: '12345' })
         .expect(201);

      expect(verified.body).toEqual({ ok: true });
      expect(sessions.completeLogin).toHaveBeenCalledWith(
         {
            challengeId: 'login-challenge',
            loginIdentifier: '09121234567',
            portalName: 'bon3'
         },
         '12345',
         expect.any(Object)
      );
      expect(String(verified.headers['set-cookie'])).toContain(
         'b3_session=session-1'
      );
   });

   it('runs registration start and verify without exposing the challenge id', async () => {
      const agent = request.agent(app.getHttpServer());
      const started = await agent
         .post('/api/auth/portal/register')
         .set('X-Bon3-Portal', 'bon3')
         .send({
            username: 'bon3_user',
            phone: '09121234567',
            nationalCode: '0013542710',
            password: 'SafePassword1!',
            passwordConfirmation: 'SafePassword1!'
         })
         .expect(201);

      expect(started.body).toEqual({
         phone: '09121234567',
         expiresIn: 120,
         otpLength: 5
      });
      expect(JSON.stringify(started.body)).not.toContain('challenge');
      await agent
         .post('/api/auth/portal/register/verify')
         .send({ otp: '12345' })
         .expect(201, { ok: true });
      expect(accounts.verifyRegistration).toHaveBeenCalledWith(
         'registration-challenge',
         '12345'
      );
   });

   it('keeps the password-reset challenge and reset token only in cookies', async () => {
      const agent = request.agent(app.getHttpServer());
      const started = await agent
         .post('/api/auth/portal/password-reset/start')
         .set('X-Bon3-Portal', 'bon3')
         .send({ phone: '09121234567', nationalCode: '0013542710' })
         .expect(201);
      expect(JSON.stringify(started.body)).not.toContain('challenge');

      const verified = await agent
         .post('/api/auth/portal/password-reset/verify')
         .send({ otp: '12345' })
         .expect(201, { ok: true });
      expect(JSON.stringify(verified.body)).not.toContain('reset-token');

      await agent
         .post('/api/auth/portal/password-reset/complete')
         .send({ password: 'NewSafePassword1!' })
         .expect(201, { ok: true });

      expect(accounts.verifyPasswordReset).toHaveBeenCalledWith(
         'password-challenge',
         '12345'
      );
      expect(accounts.completePasswordReset).toHaveBeenCalledWith(
         'reset-token',
         'NewSafePassword1!'
      );
   });

   it('rejects malformed auth payloads before calling the use case', async () => {
      await request(app.getHttpServer())
         .post('/api/auth/portal/start')
         .set('X-Bon3-Portal', 'bon3')
         .send({ username: 'a', password: 'short', extra: true })
         .expect(400);
      expect(sessions.startLogin).not.toHaveBeenCalled();
   });

   it('serves runtime config and the published dashboard as separate calls', async () => {
      await request(app.getHttpServer())
         .get('/api/fa/bon3/config')
         .expect(200, { tenantId: 'bon3', locale: 'fa', kycEnabled: true });
      await request(app.getHttpServer())
         .get('/api/fa/bon3/pages/dashboard/rendered')
         .expect(200, {
            pageName: 'dashboard',
            schema: { layout: 'bon3', sections: [] }
         });
      expect(layouts.resolveRendered).toHaveBeenCalledWith(
         'bon3',
         'dashboard',
         'fa',
         null,
         false
      );
   });

   it('keeps the runtime menu and router contracts available', async () => {
      await request(app.getHttpServer())
         .get('/api/fa/bon3/menus')
         .expect(200, [
            {
               key: 'dashboard',
               route: 'dashboard',
               label: 'خانه',
               order: 1
            }
         ]);
      await request(app.getHttpServer())
         .get('/api/fa/bon3/router')
         .expect(200, ['/bon3/dashboard']);
      expect(layouts.menuItems).toHaveBeenCalledWith('bon3', 'fa', null);
      expect(layouts.routes).toHaveBeenCalledWith('bon3');
   });

   it.each([
      ['get', '/api/fa/bon3/pages'],
      ['post', '/api/fa/bon3/pages'],
      ['put', '/api/fa/bon3/pages/dashboard'],
      ['post', '/api/fa/bon3/pages/dashboard/widgets'],
      ['post', '/api/fa/bon3/pages/dashboard/publish'],
      ['get', '/api/en/bon3/pages'],
      ['post', '/api/en/bon3/pages'],
      ['put', '/api/en/bon3/pages/dashboard'],
      ['post', '/api/en/bon3/pages/dashboard/widgets'],
      ['post', '/api/en/bon3/pages/dashboard/publish']
   ] as const)(
      'does not expose legacy page route %s %s',
      async (method, path) => {
         await request(app.getHttpServer())[method](path).send({}).expect(404);
      }
   );

   it('denies a draft preview without pages.read or a preview token', async () => {
      await request(app.getHttpServer())
         .get('/api/fa/bon3/pages/dashboard/rendered?preview=true')
         .expect(403);
      expect(layouts.resolveRendered).not.toHaveBeenCalled();
   });
});
