import { Types } from 'mongoose';
import { type RedisJsonCacheService } from '../../shared/cache/service/redis-json-cache.service';
import { CommunicationService } from '../service/communication.service';
import { type CommunicationRepository } from '../repository/communication.repository';
import { type PortalSessionRepository } from '../../auth/session/repository/portal-session.repository';
import type { CommunicationRequest } from '../types/communications.types';

describe('communication session boundary', () => {
   const owner = { userId: new Types.ObjectId(), portalName: 'partner' };
   const claims = {
      authSource: 'portal' as const,
      phone: 'test-user',
      roles: [],
      permissions: [],
      exp: Math.floor(Date.now() / 1000) + 3600
   };
   const sessions = { claims: jest.fn(), owner: jest.fn() };
   const events = {
      append: jest.fn(),
      list: jest.fn(),
      targetExists: jest.fn(),
      markRead: jest.fn()
   };
   const limiter = { consumeRateLimit: jest.fn() };
   const service = new CommunicationService(
      events as unknown as CommunicationRepository,
      sessions as unknown as PortalSessionRepository,
      limiter as unknown as RedisJsonCacheService
   );
   const request = (): CommunicationRequest =>
      ({
         cookies: { mb_session: 'session', mb_access: 'access' },
         user: claims,
         params: { portalName: 'partner', lang: 'fa' }
      }) as CommunicationRequest;
   beforeEach(() => {
      jest.clearAllMocks();
      limiter.consumeRateLimit.mockResolvedValue({ allowed: true });
      sessions.claims.mockResolvedValue(claims);
      sessions.owner.mockResolvedValue(owner);
   });
   it('derives owner exclusively from the live session', async () => {
      await expect(service.owner(request())).resolves.toEqual({
         userId: String(owner.userId),
         portalName: 'partner'
      });
      expect(sessions.claims).toHaveBeenCalledWith('session', 'access');
      expect(sessions.owner).toHaveBeenCalledWith('session', 'access');
   });
   it('rejects control identities, expired credentials and missing sessions', async () => {
      await expect(
         service.owner({
            ...request(),
            user: { ...request().user, authSource: 'control' }
         } as CommunicationRequest)
      ).rejects.toThrow('missing_portal_session');
      await expect(
         service.owner({ ...request(), cookies: {} })
      ).rejects.toThrow('missing_portal_session');
      await expect(
         service.owner({
            ...request(),
            user: { ...request().user, exp: 1 }
         } as CommunicationRequest)
      ).rejects.toThrow('missing_portal_session');
   });
   it('fails closed on a revoked session or another portal', async () => {
      sessions.claims.mockResolvedValueOnce(null);
      await expect(service.owner(request())).rejects.toThrow('invalid_session');
      sessions.owner.mockResolvedValueOnce({ ...owner, portalName: 'another' });
      await expect(service.owner(request())).rejects.toThrow(
         'portal_session_mismatch'
      );
   });
   it('scopes conversation history and fixes sender identity server-side', async () => {
      const target = { userId: String(owner.userId), portalName: 'partner' };
      await service.messages(target, 'bot-a', 9);
      expect(events.list).toHaveBeenCalledWith(
         target,
         9,
         'chat.message.created',
         'bot-a'
      );
      await service.send(
         target,
         'bot-a',
         { text: 'hi', idempotencyKey: 'same-key' },
         'user'
      );
      expect(events.append).toHaveBeenCalledWith(target, {
         type: 'chat.message.created',
         data: { text: 'hi', conversationId: 'bot-a', sender: 'user' },
         idempotencyKey: 'user_same-key'
      });
   });
   it('rejects an unknown admin target', async () => {
      events.targetExists.mockResolvedValue(false);
      await expect(
         service.target({ userId: String(owner.userId), portalName: 'partner' })
      ).rejects.toThrow('communication_target_not_found');
   });
   it('fails closed when the distributed limiter rejects or is unavailable', async () => {
      const target = { userId: String(owner.userId), portalName: 'partner' };
      limiter.consumeRateLimit.mockResolvedValueOnce({ allowed: false });
      await expect(service.allowConnection(target)).rejects.toThrow(
         'communication_rate_limit'
      );
      limiter.consumeRateLimit.mockRejectedValueOnce(
         new Error('sensitive-redis-detail')
      );
      await expect(
         service.send(
            target,
            'bot-a',
            { text: 'hello', idempotencyKey: 'message-01' },
            'user'
         )
      ).rejects.toThrow('communication_limiter_unavailable');
      expect(events.append).not.toHaveBeenCalled();
   });
});
