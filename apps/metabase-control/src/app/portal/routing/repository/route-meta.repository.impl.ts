import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { SupportedLocale } from '@metabase-workspace/control/contracts';
import { RouteMetaEntity } from '../../schema/index';
import { RouteMetaRepository } from './route-meta.repository';
import type { RouteMetaKey } from '../types/route-meta.repository.types';

@Injectable()
export class RouteMetaRepositoryImpl implements RouteMetaRepository {
   constructor(
      @InjectModel(RouteMetaEntity.name)
      private readonly model: Model<RouteMetaEntity>
   ) {}

   async upsert(
      key: RouteMetaKey,
      path: string,
      metaJson: Record<string, unknown>
   ): Promise<void> {
      await this.model.updateOne(
         key,
         { $set: { path, metaJson } },
         { upsert: true }
      );
   }

   async list(
      portalName: string,
      lang: SupportedLocale
   ): Promise<RouteMetaEntity[]> {
      return this.model.find({ portalName, lang }).sort({ pageName: 1 }).lean();
   }

   async deletePage(portalName: string, pageName: string): Promise<void> {
      await this.model.deleteMany({ portalName, pageName });
   }
}
