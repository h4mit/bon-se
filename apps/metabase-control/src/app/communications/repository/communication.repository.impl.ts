import {
   ConflictException,
   Injectable,
   NotFoundException,
   ServiceUnavailableException
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types, type ClientSession } from 'mongoose';
import type {
   PortalEvent,
   PortalEventPage,
   PortalEventType
} from '@metabase-workspace/control/contracts';
import { AuthSessionEntity } from '../../auth/schema/auth-session.schema';
import {
   CommunicationEntity,
   CommunicationCounterEntity
} from '../schema/communication.schema';
import type {
   CommunicationOwner,
   AppendCommunication,
   PendingCommunication
} from '../types/communications.types';
import { matchesCommunication } from '../policy/communication-idempotency.policy';
import { CommunicationRepository } from './communication.repository';

@Injectable()
export class CommunicationRepositoryImpl implements CommunicationRepository {
   constructor(
      @InjectConnection() private readonly connection: Connection,
      @InjectModel(CommunicationEntity.name)
      private readonly events: Model<CommunicationEntity>,
      @InjectModel(CommunicationCounterEntity.name)
      private readonly counters: Model<CommunicationCounterEntity>,
      @InjectModel(AuthSessionEntity.name)
      private readonly sessions: Model<AuthSessionEntity>
   ) {}
   async append(
      owner: CommunicationOwner,
      input: AppendCommunication
   ): Promise<PortalEvent> {
      await this.counters
         .updateOne(owner, { $setOnInsert: { cursor: 0 } }, { upsert: true })
         .catch(async (error: unknown) => {
            if (!(
               typeof error === 'object' &&
               error !== null &&
               'code' in error &&
               error.code === 11000 &&
               (await this.counters.exists(owner))
            ))
               throw error;
         });
      try {
         return await this.transact(session =>
            this.insert(owner, input, session)
         );
      } catch (error) {
         if (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            error.code === 11000
         ) {
            const existing = await this.events
               .findOne({ ...owner, idempotencyKey: input.idempotencyKey })
               .lean();
            if (existing) return this.existing(existing, input);
         }
         throw error;
      }
   }
   private async insert(
      owner: CommunicationOwner,
      input: AppendCommunication,
      session: ClientSession
   ): Promise<PortalEvent> {
      const existing = await this.events
         .findOne({ ...owner, idempotencyKey: input.idempotencyKey })
         .session(session)
         .lean();
      if (existing) return this.existing(existing, input);
      const counter = await this.counters
         .findOneAndUpdate(
            owner,
            { $inc: { cursor: 1 } },
            { upsert: true, returnDocument: 'after', session }
         )
         .lean();
      if (!counter) throw new ConflictException('communication_write_conflict');
      const record = new this.events({
         ...owner,
         ...input,
         cursor: counter.cursor,
         occurredAt: new Date().toISOString(),
         published: false
      });
      await record.save({ session });
      return this.map(record);
   }
   async list(
      owner: CommunicationOwner,
      after: number,
      type?: PortalEventType,
      conversationId?: string
   ): Promise<PortalEventPage> {
      const rows = await this.events
         .find({
            ...owner,
            cursor: { $gt: after },
            ...(type ? { type } : {}),
            ...(conversationId ? { 'data.conversationId': conversationId } : {})
         })
         .sort({ cursor: 1 })
         .limit(51)
         .lean();
      const items = rows.slice(0, 50).map(row => this.map(row));
      return {
         items,
         cursor: items.at(-1)?.cursor ?? after,
         hasMore: rows.length > 50
      };
   }
   async markRead(owner: CommunicationOwner, id: string): Promise<PortalEvent> {
      return this.transact(async session => {
         const notification = await this.events
            .findOne({ ...owner, _id: id, type: 'notification.created' })
            .session(session);
         if (!notification)
            throw new NotFoundException('notification_not_found');
         if (!notification.readAt) {
            notification.readAt = new Date().toISOString();
            await notification.save({ session });
            await this.insert(
               owner,
               {
                  type: 'notification.read',
                  data: { text: '', notificationId: id },
                  idempotencyKey: `read_${id}`
               },
               session
            );
         }
         return this.map(notification);
      });
   }
   async pending(): Promise<PendingCommunication[]> {
      const rows = await this.events
         .find({ published: false })
         .sort({ _id: 1 })
         .limit(100)
         .select({ _id: 1, userId: 1, portalName: 1 })
         .lean();
      return rows.map(row => ({
         id: String(row._id),
         owner: { userId: row.userId, portalName: row.portalName }
      }));
   }
   async published(id: string): Promise<void> {
      await this.events.updateOne({ _id: id }, { $set: { published: true } });
   }
   async targetExists(owner: CommunicationOwner): Promise<boolean> {
      return Boolean(
         await this.sessions.exists({
            userId: new Types.ObjectId(owner.userId),
            portalName: owner.portalName,
            authorizationHydrated: true
         })
      );
   }
   private async transact<T>(
      work: (session: ClientSession) => Promise<T>
   ): Promise<T> {
      try {
         return await this.connection.transaction(work, {
            readConcern: { level: 'snapshot' },
            writeConcern: { w: 'majority' },
            maxCommitTimeMS: 5000
         });
      } catch (error) {
         if (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            error.code === 20
         )
            throw new ServiceUnavailableException(
               'communications_replica_set_required'
            );
         throw error;
      }
   }
   private existing(
      record: CommunicationEntity & { _id: Types.ObjectId },
      input: AppendCommunication
   ): PortalEvent {
      if (!matchesCommunication(this.map(record), input))
         throw new ConflictException('idempotency_key_reused');
      return this.map(record);
   }
   private map(
      record: CommunicationEntity & { _id: Types.ObjectId }
   ): PortalEvent {
      return {
         version: 1,
         id: String(record._id),
         cursor: record.cursor,
         type: record.type,
         occurredAt: record.occurredAt,
         data: record.data,
         ...(record.readAt ? { readAt: record.readAt } : {})
      };
   }
}
