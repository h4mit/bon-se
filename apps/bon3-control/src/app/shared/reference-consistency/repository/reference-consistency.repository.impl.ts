import { ConflictException, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { ReferenceCoordinationEntity } from '../schema/reference-coordination.schema';
import type { ReferenceDeletionClaim } from '../types/reference-consistency.types';
import { ReferenceConsistencyRepository } from './reference-consistency.repository';

@Injectable()
export class ReferenceConsistencyRepositoryImpl implements ReferenceConsistencyRepository {
   constructor(
      @InjectConnection() private readonly connection: Connection,
      @InjectModel(ReferenceCoordinationEntity.name)
      private readonly model: Model<ReferenceCoordinationEntity>
   ) {}

   async withActive<T>(
      keys: readonly string[],
      work: (session: ClientSession) => Promise<T>
   ): Promise<T> {
      return this.connection.transaction(async session => {
         for (const key of [...new Set(keys)].sort())
            await this.touchActive(key);
         return work(session);
      });
   }

   async withResolvedActive<T>(
      baseKeys: readonly string[],
      resolveKeys: () => Promise<readonly string[]>,
      work: (session: ClientSession) => Promise<T>
   ): Promise<T> {
      return this.connection.transaction(async session => {
         const initial = [...new Set(baseKeys)].sort();
         for (const key of initial) await this.touchActive(key);
         const resolved = [...new Set(await resolveKeys())]
            .filter(key => !initial.includes(key))
            .sort();
         for (const key of resolved) await this.touchActive(key);
         return work(session);
      });
   }

   async withResourceWrite<T>(
      resourceKey: string,
      resolveReferenceKeys: () => Promise<readonly string[]>,
      work: (session: ClientSession) => Promise<T>
   ): Promise<T> {
      return this.connection.transaction(async session => {
         await this.touchResource(resourceKey);
         const references = [...new Set(await resolveReferenceKeys())]
            .filter(key => key !== resourceKey)
            .sort();
         for (const key of references) await this.touchActive(key);
         return work(session);
      });
   }

   async deleteAtomic<T>(
      key: string,
      work: (session: ClientSession) => Promise<T>
   ): Promise<T> {
      return this.connection.transaction(async session => {
         const existing = await this.model.findOne({ key }).lean();
         if (existing?.state === 'deleted') return work(session);
         await this.claim(key, undefined);
         const result = await work(session);
         await this.model.updateOne(
            { key, state: 'deleting' },
            {
               $set: { state: 'deleted' },
               $inc: { revision: 1 },
               $unset: { payload: 1 }
            }
         );
         return result;
      });
   }

   async beginDeletion<TPayload>(
      key: string,
      prepare: () => Promise<TPayload>
   ): Promise<ReferenceDeletionClaim<TPayload>> {
      return this.connection.transaction(async () => {
         const existing = await this.model.findOne({ key }).lean();
         if (existing?.state === 'deleting') {
            const operationId =
               existing.operationId ?? (await this.assignOperationId(key));
            return {
               owner: false,
               completed: false,
               operationId,
               payload: existing.payload as TPayload
            };
         }
         if (existing?.state === 'deleted') {
            return {
               owner: false,
               completed: true,
               operationId: existing.operationId ?? '',
               payload: existing.payload as TPayload
            };
         }
         const payload = await prepare();
         const operationId = await this.claim(key, payload);
         return { owner: true, completed: false, operationId, payload };
      });
   }

   async finishDeletion(
      key: string,
      operationId: string,
      finalState: 'active' | 'deleted',
      work: () => Promise<void>
   ): Promise<boolean> {
      return this.connection.transaction(async () => {
         const existing = await this.model.findOne({ key }).lean();
         if (existing?.operationId !== operationId)
            throw new ConflictException('resource_deletion_changed');
         if (existing?.state === finalState) return false;
         const touched = await this.model.updateOne(
            { key, state: 'deleting', operationId },
            { $inc: { revision: 1 } }
         );
         if (!touched.matchedCount)
            throw new ConflictException('resource_not_deleting');
         await work();
         await this.model.updateOne(
            { key, state: 'deleting', operationId },
            {
               $set: { state: finalState },
               $inc: { revision: 1 }
            }
         );
         return true;
      });
   }

   private async touchActive(key: string): Promise<void> {
      try {
         const result = await this.model.updateOne(
            { key, state: 'active' },
            {
               $setOnInsert: { key, state: 'active' },
               $inc: { revision: 1 }
            },
            { upsert: true }
         );
         if (!result.matchedCount && !result.upsertedCount) {
            throw new ConflictException('resource_deletion_in_progress');
         }
      } catch (error) {
         if (isDuplicateKeyError(error)) {
            throw new ConflictException('resource_deletion_in_progress');
         }
         throw error;
      }
   }

   private async touchResource(key: string): Promise<void> {
      try {
         const result = await this.model.updateOne(
            { key, state: { $in: ['active', 'deleted'] } },
            {
               $set: { state: 'active' },
               $setOnInsert: { key },
               $inc: { revision: 1 },
               $unset: { payload: 1 }
            },
            { upsert: true }
         );
         if (!result.matchedCount && !result.upsertedCount) {
            throw new ConflictException('resource_deletion_in_progress');
         }
      } catch (error) {
         if (isDuplicateKeyError(error)) {
            throw new ConflictException('resource_deletion_in_progress');
         }
         throw error;
      }
   }

   private async claim(key: string, payload: unknown): Promise<string> {
      await this.touchActive(key);
      const operationId = randomUUID();
      const result = await this.model.updateOne(
         { key, state: 'active' },
         {
            $set: { state: 'deleting', operationId, payload },
            $inc: { revision: 1 }
         }
      );
      if (!result.matchedCount)
         throw new ConflictException('resource_deletion_in_progress');
      return operationId;
   }

   private async assignOperationId(key: string): Promise<string> {
      const operationId = randomUUID();
      const existing = await this.model
         .findOneAndUpdate(
            { key, state: 'deleting' },
            [
               {
                  $set: {
                     operationId: { $ifNull: ['$operationId', operationId] }
                  }
               }
            ],
            { returnDocument: 'after', updatePipeline: true }
         )
         .lean();
      if (!existing?.operationId)
         throw new ConflictException('resource_deletion_changed');
      return existing.operationId;
   }
}

function isDuplicateKeyError(error: unknown): boolean {
   return (
      typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === 11000
   );
}
