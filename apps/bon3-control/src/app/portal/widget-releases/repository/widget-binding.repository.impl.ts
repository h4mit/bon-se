import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { WidgetBindingEntity } from '../../schema/index';
import { WidgetBindingRepository } from './widget-binding.repository';
import type { WidgetBinding } from '../types/widget-binding.repository.types';

@Injectable()
export class WidgetBindingRepositoryImpl implements WidgetBindingRepository {
   constructor(
      @InjectModel(WidgetBindingEntity.name)
      private readonly model: Model<WidgetBindingEntity>
   ) {}

   async upsert({
      portalName,
      widgetId,
      ...binding
   }: WidgetBinding): Promise<void> {
      await this.model.updateOne(
         { portalName, widgetId },
         { $set: binding },
         { upsert: true }
      );
   }

   async listByPortal(portalName: string): Promise<WidgetBindingEntity[]> {
      return this.model.find({ portalName }).sort({ widgetId: 1 }).lean();
   }

   async deleteByWidgetId(widgetId: string): Promise<void> {
      await this.model.deleteMany({ widgetId });
   }
}
