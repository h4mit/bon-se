import {
   ConflictException,
   Injectable,
   NotFoundException
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { ServiceContract } from '@metabase-workspace/control/contracts';
import { ServiceContractEntity } from '../schema/index';
import { ServiceContractRepository } from './service-contract.repository';
import type {
   ServiceAccessPolicy,
   ServiceContractChanges
} from './types/service-contract.repository.types';

const DUPLICATE_KEY_ERROR = 11000;

@Injectable()
export class ServiceContractRepositoryImpl implements ServiceContractRepository {
   constructor(
      @InjectModel(ServiceContractEntity.name)
      private readonly model: Model<ServiceContractEntity>
   ) {}

   async list(): Promise<ServiceContractEntity[]> {
      return this.model.find().sort({ serviceKey: 1 }).lean().exec();
   }

   async find(serviceKey: string): Promise<ServiceContractEntity | null> {
      return this.model.findOne({ serviceKey }).lean();
   }

   async get(serviceKey: string): Promise<ServiceContractEntity> {
      const contract = await this.find(serviceKey);
      if (!contract) throw new NotFoundException('service_contract_not_found');
      return contract;
   }

   async activePolicyForService(
      microserviceKey: string
   ): Promise<ServiceAccessPolicy | null> {
      const contracts = await this.model
         .find(
            { status: 'active', microserviceKey },
            { ownerWidgetIds: 1, methods: 1, refreshesSession: 1 }
         )
         .lean()
         .exec();
      if (contracts.length === 0) return null;
      return {
         widgetIds: [
            ...new Set(contracts.flatMap(contract => contract.ownerWidgetIds))
         ],
         methods: [
            ...new Set(
               contracts
                  .flatMap(contract => contract.methods)
                  .map(method => method.toUpperCase())
            )
         ],
         refreshesSession: contracts.some(
            contract => contract.refreshesSession === true
         )
      };
   }

   /**
    * Inserts only when the key is free. `$setOnInsert` detects an existing
    * contract even where the unique index was never built, and stores empty
    * descriptions the same way existing contracts were stored.
    */
   async create(contract: ServiceContract): Promise<void> {
      const { serviceKey, ...fields } = contract;
      try {
         const result = await this.model.updateOne(
            { serviceKey },
            { $setOnInsert: fields },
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

   async update(
      serviceKey: string,
      changes: ServiceContractChanges
   ): Promise<ServiceContractEntity | null> {
      return this.model
         .findOneAndUpdate(
            { serviceKey },
            { $set: changes },
            { returnDocument: 'after' }
         )
         .lean();
   }

   async delete(serviceKey: string): Promise<boolean> {
      const result = await this.model.deleteOne({ serviceKey });
      return result.deletedCount > 0;
   }

   async addOwner(serviceKeys: string[], widgetId: string): Promise<number> {
      if (serviceKeys.length === 0) return 0;
      const result = await this.model.updateMany(
         { serviceKey: { $in: serviceKeys } },
         { $addToSet: { ownerWidgetIds: widgetId } }
      );
      return result.modifiedCount;
   }

   async countForMicroservice(microserviceKey: string): Promise<number> {
      return this.model.countDocuments({ microserviceKey });
   }

   async isWidgetInUse(widgetId: string): Promise<boolean> {
      return (await this.model.exists({ ownerWidgetIds: widgetId })) !== null;
   }
}

function isDuplicateKeyError(error: unknown): boolean {
   return (
      typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR
   );
}
