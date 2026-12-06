import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { CacheEntryEntity } from '../schema/index';
import { RenderCacheRepository } from './render-cache.repository';

@Injectable()
export class RenderCacheRepositoryImpl implements RenderCacheRepository {
   constructor(
      @InjectModel(CacheEntryEntity.name)
      private readonly model: Model<CacheEntryEntity>
   ) {}

   async set(key: string, value: Record<string, unknown>): Promise<void> {
      await this.model.updateOne(
         { key },
         { $set: { value, at: new Date().toISOString() } },
         { upsert: true }
      );
   }

   async list(): Promise<CacheEntryEntity[]> {
      return this.model.find().lean();
   }

   async clear(key: string): Promise<void> {
      await this.model.deleteOne({ key });
   }
}
