import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model } from 'mongoose';
import { AdministrativeAuditEntity } from '../schema/administrative-audit.schema';
import type { AdministrativeAuditRecord } from '../types/administrative-operation.types';
import { AdministrativeAuditRepository } from './administrative-audit.repository';

@Injectable()
export class AdministrativeAuditRepositoryImpl implements AdministrativeAuditRepository {
   constructor(
      @InjectModel(AdministrativeAuditEntity.name)
      private readonly model: Model<AdministrativeAuditEntity>
   ) {}

   async append(
      record: AdministrativeAuditRecord,
      session: ClientSession
   ): Promise<void> {
      const { actor, ...audit } = record;
      await this.model.create(
         [
            {
               ...audit,
               actorType: actor.type,
               actorId: actor.id
            }
         ],
         { session }
      );
   }
}
