import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AnalyticsEntity } from '../../schema/index';
import { PortalActivityRepository } from './portal-activity.repository';

const RECENT_LIMIT = 200;

@Injectable()
export class PortalActivityRepositoryImpl implements PortalActivityRepository {
   constructor(
      @InjectModel(AnalyticsEntity.name)
      private readonly model: Model<AnalyticsEntity>
   ) {}

   async track(portal: string, page: string, action: string): Promise<void> {
      await this.model.create({
         portal,
         page,
         action,
         at: new Date().toISOString()
      });
   }

   async recent(portal: string): Promise<AnalyticsEntity[]> {
      return this.model
         .find({ portal })
         .sort({ createdAt: -1 })
         .limit(RECENT_LIMIT)
         .lean();
   }
}
