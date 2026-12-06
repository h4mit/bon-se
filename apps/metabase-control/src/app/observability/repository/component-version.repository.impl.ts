import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { VersionEntity } from '../schema/index';
import { ComponentVersionRepository } from './component-version.repository';

@Injectable()
export class ComponentVersionRepositoryImpl implements ComponentVersionRepository {
   constructor(
      @InjectModel(VersionEntity.name)
      private readonly model: Model<VersionEntity>
   ) {}

   async set(name: string, version: string): Promise<void> {
      await this.model.updateOne(
         { name },
         { $set: { version } },
         { upsert: true }
      );
   }

   async list(): Promise<VersionEntity[]> {
      return this.model.find().lean();
   }
}
