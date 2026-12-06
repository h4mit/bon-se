import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { ServiceCategoryEntity } from '../../schema/index';
import { ServiceCategoryRepository } from './service-category.repository';
import type { ServiceCategoryPayload } from '../types/service-category.repository.types';

const MENU_ORDER = { order: 1, key: 1 } as const;

@Injectable()
export class ServiceCategoryRepositoryImpl implements ServiceCategoryRepository {
   constructor(
      @InjectModel(ServiceCategoryEntity.name)
      private readonly model: Model<ServiceCategoryEntity>
   ) {}

   async listAll(portalName: string): Promise<ServiceCategoryEntity[]> {
      return this.model.find({ portalName }).sort(MENU_ORDER).lean().exec();
   }

   async listActive(portalName: string): Promise<ServiceCategoryEntity[]> {
      return this.model
         .find({ portalName, isActive: true })
         .sort(MENU_ORDER)
         .lean()
         .exec();
   }

   async upsert(
      portalName: string,
      key: string,
      payload: ServiceCategoryPayload
   ): Promise<void> {
      await this.model.updateOne(
         { portalName, key },
         { $set: payload },
         { upsert: true }
      );
   }

   async delete(portalName: string, key: string): Promise<boolean> {
      const result = await this.model.deleteOne({ portalName, key });
      return result.deletedCount > 0;
   }

   async setActive(
      portalName: string,
      key: string,
      isActive: boolean
   ): Promise<void> {
      await this.model.updateOne({ portalName, key }, { $set: { isActive } });
   }
}
