import 'reflect-metadata';
import {
   Logger,
   ValidationPipe,
   UnauthorizedException,
   type INestApplication
} from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { Subject } from 'rxjs';
import { AuthGuard } from '../src/app/auth/access/guard/auth.guard';
import { PermissionsGuard } from '../src/app/auth/access/guard/permissions.guard';
import { CsrfGuard } from '../src/app/auth/access/guard/csrf.guard';
import { AccessTokenService } from '../src/app/auth/access/service/access-token.service';
import { ControlUserService } from '../src/app/auth/control-users/service/control-user.service';
import { AuthCookieService } from '../src/app/auth/session/service/auth-cookie.service';
import { PortalSessionService } from '../src/app/auth/session/service/portal-session.service';
import { PortalSessionRepository } from '../src/app/auth/session/repository/portal-session.repository';
import { CommunicationController } from '../src/app/communications/controller/communication.controller';
import { CommunicationAdminController } from '../src/app/communications/controller/communication.admin.controller';
import { CommunicationService } from '../src/app/communications/service/communication.service';
import { CommunicationStream } from '../src/app/communications/service/communication-stream.service';
import { CommunicationBus } from '../src/app/communications/service/communication-bus.service';
import { CommunicationRepository } from '../src/app/communications/repository/communication.repository';
import { RedisJsonCacheService } from '../src/app/shared/cache/service/redis-json-cache.service';
import { ApiResponseInterceptor } from '../src/app/observability/http-response/interceptor/api-response.interceptor';
import type {
   AuthClaims,
   PortalEvent
} from '@metabase-workspace/control/contracts';

/** Real HTTP validation, auth/permission/CSRF guards, use case and SSE transport. Persistence is tested separately on a replica set. */
describe('communications HTTP boundary', () => {
   let app: INestApplication;
   let url: string;
   let portalToken: string;
   let controlToken: string;
   let revoked = false;
   const userId = new Types.ObjectId();
   const portalClaims: AuthClaims = {
      authSource: 'portal',
      phone: 'test-user',
      roles: [],
      permissions: [],
      exp: Math.floor(Date.now() / 1000) + 3600
   };
   const controlClaims: AuthClaims = {
      ...portalClaims,
      authSource: 'control',
      roles: ['super-admin'],
      permissions: ['admin.manage']
   };
   const changes = new Subject<string>();
   const event: PortalEvent = {
      version: 1,
      id: String(new Types.ObjectId()),
      cursor: 1,
      type: 'chat.message.created',
      occurredAt: new Date().toISOString(),
      data: { text: 'سلام', sender: 'agent', conversationId: 'bot-a' }
   };
   const events = {
      list: jest.fn(),
      append: jest.fn(),
      markRead: jest.fn(),
      targetExists: jest.fn()
   };
   beforeAll(async () => {
      const module = await Test.createTestingModule({
         imports: [
            JwtModule.register({
               secret: 'communications-test-secret-at-least-32-chars'
            })
         ],
         controllers: [CommunicationController, CommunicationAdminController],
         providers: [
            CommunicationService,
            CommunicationStream,
            AuthGuard,
            PermissionsGuard,
            CsrfGuard,
            AccessTokenService,
            {
               provide: Logger,
               useValue: { warn: jest.fn(), debug: jest.fn(), error: jest.fn() }
            },
            {
               provide: PortalSessionService,
               useValue: {
                  authenticate: () => {
                     if (revoked)
                        throw new UnauthorizedException('invalid_session');
                     return Promise.resolve({ claims: portalClaims });
                  }
               }
            },
            { provide: AuthCookieService, useValue: { setSession: jest.fn() } },
            {
               provide: ControlUserService,
               useValue: {
                  authoritativeClaims: () => Promise.resolve(controlClaims)
               }
            },
            {
               provide: PortalSessionRepository,
               useValue: {
                  claims: () => Promise.resolve(revoked ? null : portalClaims),
                  owner: () =>
                     Promise.resolve({ userId, portalName: 'partner' })
               }
            },
            { provide: CommunicationRepository, useValue: events },
            {
               provide: CommunicationBus,
               useValue: { key: () => 'partner:user', changes }
            },
            {
               provide: RedisJsonCacheService,
               useValue: {
                  consumeRateLimit: () => Promise.resolve({ allowed: true })
               }
            }
         ]
      }).compile();
      app = module.createNestApplication();
      app.use(cookieParser());
      app.setGlobalPrefix('api');
      app.useGlobalPipes(
         new ValidationPipe({
            whitelist: true,
            forbidUnknownValues: true,
            forbidNonWhitelisted: true,
            transform: true
         })
      );
      app.useGlobalGuards(
         app.get(AuthGuard),
         app.get(PermissionsGuard),
         app.get(CsrfGuard)
      );
      app.useGlobalInterceptors(new ApiResponseInterceptor());
      await app.listen(0, '127.0.0.1');
      url = await app.getUrl();
      portalToken = app.get(AccessTokenService).encode(portalClaims);
      controlToken = app.get(AccessTokenService).encode(controlClaims);
   });
   beforeEach(() => {
      revoked = false;
      events.list
         .mockReset()
         .mockResolvedValue({ items: [event], cursor: 1, hasMore: false });
      events.append.mockReset().mockResolvedValue(event);
      events.targetExists.mockResolvedValue(true);
   });
   afterAll(async () => {
      changes.complete();
      await app.close();
   });
   const base = '/api/portal/partner/fa/communications';
   const cookies = (): string[] => [
      `mb_session=portal-session; mb_access=${portalToken}; mb_csrf=csrf`
   ];
   it('requires portal session and rejects another portal or control identity', async () => {
      await request(app.getHttpServer())
         .get(`${base}/notifications`)
         .expect(401);
      await request(app.getHttpServer())
         .get('/api/portal/another/fa/communications/notifications')
         .set('Cookie', cookies())
         .expect(403);
      await request(app.getHttpServer())
         .get(`${base}/notifications`)
         .set('Cookie', `mb_access=${controlToken}`)
         .expect(401);
   });
   it('rejects unknown payload fields, invalid message text, negative cursors and writes without CSRF', async () => {
      const endpoint = `${base}/conversations/bot-a/messages`;
      await request(app.getHttpServer())
         .post(endpoint)
         .set('Cookie', cookies())
         .send({ text: 'hello', idempotencyKey: 'message-01' })
         .expect(403);
      for (const body of [
         { text: 'hello', idempotencyKey: 'message-01', userId: 'spoof' },
         { text: '  ', idempotencyKey: 'message-01' },
         { text: 'x'.repeat(4001), idempotencyKey: 'message-01' }
      ]) {
         await request(app.getHttpServer())
            .post(endpoint)
            .set('Cookie', cookies())
            .set('x-csrf-token', 'csrf')
            .send(body)
            .expect(400);
      }
      await request(app.getHttpServer())
         .get(`${base}/notifications?after=-1`)
         .set('Cookie', cookies())
         .expect(400);
      expect(events.append).not.toHaveBeenCalled();
   });
   it('persists a user message under the server owner and returns a normal HTTP envelope', async () => {
      const response = await request(app.getHttpServer())
         .post(`${base}/conversations/bot-a/messages`)
         .set('Cookie', cookies())
         .set('x-csrf-token', 'csrf')
         .send({ text: 'hello', idempotencyKey: 'message-01' })
         .expect(201);
      expect(response.body.data.id).toBe(event.id);
      expect(events.append).toHaveBeenCalledWith(
         { userId: String(userId), portalName: 'partner' },
         expect.objectContaining({
            data: { text: 'hello', conversationId: 'bot-a', sender: 'user' }
         })
      );
   });
   it('rejects a portal user on the internal publish endpoint', async () => {
      await request(app.getHttpServer())
         .post(`/api/admin/communications/partner/${userId}/messages`)
         .set('Cookie', cookies())
         .set('x-csrf-token', 'csrf')
         .send({
            text: 'reply',
            idempotencyKey: 'reply-001',
            conversationId: 'bot-a'
         })
         .expect(401);
   });
   it('allows an authorized internal agent to reply', async () => {
      await request(app.getHttpServer())
         .post(`/api/admin/communications/partner/${userId}/messages`)
         .set('Cookie', `mb_access=${controlToken}; mb_csrf=csrf`)
         .set('x-csrf-token', 'csrf')
         .send({
            text: 'reply',
            idempotencyKey: 'reply-001',
            conversationId: 'bot-a'
         })
         .expect(201);
      expect(events.append).toHaveBeenCalledWith(
         expect.anything(),
         expect.objectContaining({
            data: { text: 'reply', conversationId: 'bot-a', sender: 'agent' }
         })
      );
   });
   it('streams raw SSE, honors Last-Event-ID and cleans up on disconnect', async () => {
      const abort = new AbortController();
      const response = await fetch(`${url}${base}/stream?after=0`, {
         headers: { Cookie: cookies()[0], 'Last-Event-ID': '4' },
         signal: abort.signal
      });
      expect(response.headers.get('content-type')).toContain(
         'text/event-stream'
      );
      expect(response.headers.get('x-accel-buffering')).toBe('no');
      const reader = response.body?.getReader();
      const chunk = await reader?.read();
      expect(new TextDecoder().decode(chunk?.value)).toContain(
         'event: portal.event.v1'
      );
      expect(events.list).toHaveBeenCalledWith(
         { userId: String(userId), portalName: 'partner' },
         4
      );
      abort.abort();
      await reader?.cancel().catch(() => undefined);
      reader?.releaseLock();
   });
   it('rejects a revoked session and malformed Last-Event-ID before opening the stream', async () => {
      await request(app.getHttpServer())
         .get(`${base}/stream`)
         .set('Cookie', cookies())
         .set('Last-Event-ID', 'NaN')
         .expect(400);
      revoked = true;
      await request(app.getHttpServer())
         .get(`${base}/notifications`)
         .set('Cookie', cookies())
         .expect(401);
   });
});
