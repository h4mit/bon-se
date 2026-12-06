import {
   ForbiddenException,
   HttpException,
   ServiceUnavailableException,
   Injectable,
   NotFoundException,
   UnauthorizedException
} from '@nestjs/common';
import type {
   PortalEvent,
   PortalEventPage,
   SendPortalMessage,
   CreatePortalNotification
} from '@metabase-workspace/control/contracts';
import { PortalSessionRepository } from '../../auth/session/repository/portal-session.repository';
import { RedisJsonCacheService } from '../../shared/cache/service/redis-json-cache.service';
import { CommunicationRepository } from '../repository/communication.repository';
import type {
   CommunicationOwner,
   CommunicationRequest
} from '../types/communications.types';
@Injectable()
export class CommunicationService {
   constructor(
      private readonly events: CommunicationRepository,
      private readonly sessions: PortalSessionRepository,
      private readonly cache: RedisJsonCacheService
   ) {}
   async owner(request: CommunicationRequest): Promise<CommunicationOwner> {
      const sessionId = request.cookies?.mb_session;
      const access = request.cookies?.mb_access;
      if (
         request.user?.authSource !== 'portal' ||
         !sessionId ||
         !access ||
         request.user.exp * 1000 <= Date.now()
      )
         throw new UnauthorizedException('missing_portal_session');
      const claims = await this.sessions.claims(sessionId, access);
      const owner = await this.sessions.owner(sessionId, access);
      if (!claims || !owner) throw new UnauthorizedException('invalid_session');
      if (owner.portalName !== request.params.portalName)
         throw new ForbiddenException('portal_session_mismatch');
      return { userId: String(owner.userId), portalName: owner.portalName };
   }
   list(
      owner: CommunicationOwner,
      after: number,
      notifications = false
   ): Promise<PortalEventPage> {
      return this.events.list(
         owner,
         after,
         notifications ? 'notification.created' : undefined
      );
   }
   messages(
      owner: CommunicationOwner,
      conversationId: string,
      after: number
   ): Promise<PortalEventPage> {
      return this.events.list(
         owner,
         after,
         'chat.message.created',
         conversationId
      );
   }
   async send(
      owner: CommunicationOwner,
      conversationId: string,
      input: SendPortalMessage,
      sender: 'user' | 'agent'
   ): Promise<PortalEvent> {
      await this.limit(owner, 'write', 120);
      return this.events.append(owner, {
         type: 'chat.message.created',
         data: { text: input.text, conversationId, sender },
         idempotencyKey: `${sender}_${input.idempotencyKey}`
      });
   }
   async notify(
      owner: CommunicationOwner,
      input: CreatePortalNotification
   ): Promise<PortalEvent> {
      await this.limit(owner, 'write', 120);
      return this.events.append(owner, {
         type: 'notification.created',
         data: { text: input.text, title: input.title },
         idempotencyKey: `notification_${input.idempotencyKey}`
      });
   }
   read(owner: CommunicationOwner, id: string): Promise<PortalEvent> {
      return this.events.markRead(owner, id);
   }
   async allowConnection(owner: CommunicationOwner): Promise<void> {
      await this.limit(owner, 'connect', 30);
   }
   private async limit(
      owner: CommunicationOwner,
      operation: string,
      limit: number
   ): Promise<void> {
      let allowed: boolean;
      try {
         allowed = (
            await this.cache.consumeRateLimit(
               `communications:${operation}:${owner.portalName}:${owner.userId}`,
               limit,
               60
            )
         ).allowed;
      } catch {
         throw new ServiceUnavailableException(
            'communication_limiter_unavailable'
         );
      }
      if (!allowed) throw new HttpException('communication_rate_limit', 429);
   }
   async target(owner: CommunicationOwner): Promise<CommunicationOwner> {
      if (!(await this.events.targetExists(owner)))
         throw new NotFoundException('communication_target_not_found');
      return owner;
   }
}
