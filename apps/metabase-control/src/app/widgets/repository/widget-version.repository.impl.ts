import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { WidgetVersionEntity } from '../schema/index';
import { WidgetVersionRepository } from './widget-version.repository';

@Injectable()
export class WidgetVersionRepositoryImpl implements WidgetVersionRepository {
   constructor(
      @InjectModel(WidgetVersionEntity.name)
      private readonly model: Model<WidgetVersionEntity>
   ) {}

   async set(widgetId: string, version: string): Promise<void> {
      await this.model.updateOne(
         { widgetId },
         { $set: { version } },
         { upsert: true }
      );
   }

   async list(): Promise<WidgetVersionEntity[]> {
      return this.model.find().sort({ widgetId: 1 }).lean();
   }

   async delete(widgetId: string, version: string): Promise<void> {
      await this.model.deleteOne({ widgetId, version });
   }
}
