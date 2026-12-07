import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import type { AuthClaims } from '@bon3/control-contracts';
import { currentRequestId } from '../../../observability/request-context/middleware/request-context.middleware';
import { controlAdministrativeActor } from '../policy/administrative-operation.policy';
import { AdministrativeAuditEntity } from '../schema/administrative-audit.schema';
import type {
   AdministrativeHistoryFilter,
   AdministrativeHistoryPage
} from '../types/administrative-history.types';

const PAGE_SIZE = 50;

@Injectable()
export class AdministrativeHistoryService {
   constructor(
      @InjectModel(AdministrativeAuditEntity.name)
      private readonly audits: Model<AdministrativeAuditEntity>
   ) {}

   async search({
      before,
      ...filters
   }: AdministrativeHistoryFilter): Promise<AdministrativeHistoryPage> {
      const criteria = Object.fromEntries(
         Object.entries(filters).filter(([, value]) => value !== undefined)
      );
      const rows = await this.audits
         .find({
            ...criteria,
            ...(before ? { _id: { $lt: new Types.ObjectId(before) } } : {})
         })
         .sort({ _id: -1 })
         .limit(PAGE_SIZE + 1)
         .lean();
      const entries = rows.slice(0, PAGE_SIZE).map(row => ({
         id: row._id.toHexString(),
         at: row.createdAt.toISOString(),
         action: row.action,
         actorId: row.actorId,
         targetType: row.targetType,
         targetId: row.targetId,
         portalName: row.portalName,
         requestId: row.requestId,
         expectedRevision: row.expectedRevision,
         resultingRevision: row.resultingRevision
      }));
      return {
         entries,
         ...(rows.length > PAGE_SIZE ? { next: entries[PAGE_SIZE - 1].id } : {})
      };
   }

   async controlUserChange<T extends { id: string }>(
      claims: AuthClaims | undefined,
      action: 'user.create' | 'user.update' | 'user.reset-password',
      write: () => Promise<T>
   ): Promise<T> {
      const actor = controlAdministrativeActor(claims);
      return this.audits.db.transaction(async session => {
         const user = await write();
         await this.audits.create(
            [
               {
                  action,
                  actorType: actor.type,
                  actorId: actor.id,
                  targetType: 'control-user',
                  targetId: user.id,
                  requestId: currentRequestId()
               }
            ],
            { session }
         );
         return user;
      });
   }
}
