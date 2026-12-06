import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { MicroserviceEntity } from '../schema/index';
import { ServiceRegistryRepository } from './service-registry.repository';
import type { MicroserviceTarget } from './types/service-registry.repository.types';

const DUPLICATE_KEY_ERROR = 11000;

@Injectable()
export class ServiceRegistryRepositoryImpl implements ServiceRegistryRepository {
   constructor(
      @InjectModel(MicroserviceEntity.name)
      private readonly microserviceModel: Model<MicroserviceEntity>
   ) {}

   async microservice(key: string): Promise<MicroserviceEntity | null> {
      return this.microserviceModel.findOne({ key }).lean();
   }

   async microservices(): Promise<MicroserviceEntity[]> {
      return this.microserviceModel.find().sort({ key: 1 }).lean();
   }

   async createMicroservice(
      key: string,
      target: MicroserviceTarget
   ): Promise<void> {
      try {
         const result = await this.microserviceModel.updateOne(
            { key },
            { $setOnInsert: { ...target } },
            { upsert: true }
         );
         if (result.upsertedCount === 0) {
            throw new ConflictException('service_exists');
         }
      } catch (error) {
         if (isDuplicateKeyError(error))
            throw new ConflictException('service_exists');
         throw error;
      }
   }

   async setMicroservice(
      key: string,
      target: MicroserviceTarget
   ): Promise<boolean> {
      const result = await this.microserviceModel.updateOne(
         { key },
         target.port === undefined
            ? { $set: { url: target.url }, $unset: { port: '' } }
            : { $set: { url: target.url, port: target.port } }
      );
      return result.matchedCount > 0;
   }

   async deleteMicroservice(key: string): Promise<boolean> {
      const result = await this.microserviceModel.deleteOne({ key });
      return result.deletedCount > 0;
   }
}

function isDuplicateKeyError(error: unknown): boolean {
   return (
      typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR
   );
}
