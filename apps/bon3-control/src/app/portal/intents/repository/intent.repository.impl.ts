import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { IntentEntity } from '../../schema/index';
import { IntentRepository } from './intent.repository';

@Injectable()
export class IntentRepositoryImpl implements IntentRepository {
   constructor(
      @InjectModel(IntentEntity.name)
      private readonly model: Model<IntentEntity>
   ) {}

   async publish(
      action: string,
      source: string,
      payload: Record<string, unknown>
   ): Promise<void> {
      await this.model.create({ action, source, payload });
   }

   async listBySource(source: string): Promise<IntentEntity[]> {
      return this.model.find({ source }).sort({ createdAt: -1 }).lean();
   }
}
