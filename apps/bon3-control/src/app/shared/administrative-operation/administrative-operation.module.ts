import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdministrativeAuditRepository } from './repository/administrative-audit.repository';
import { AdministrativeAuditRepositoryImpl } from './repository/administrative-audit.repository.impl';
import {
   AdministrativeAuditEntity,
   AdministrativeAuditSchema
} from './schema/administrative-audit.schema';
import { AdministrativeOperationService } from './service/administrative-operation.service';

@Module({
   imports: [
      MongooseModule.forFeature([
         {
            name: AdministrativeAuditEntity.name,
            schema: AdministrativeAuditSchema
         }
      ])
   ],
   providers: [
      {
         provide: AdministrativeAuditRepository,
         useClass: AdministrativeAuditRepositoryImpl
      },
      AdministrativeOperationService
   ],
   exports: [AdministrativeOperationService]
})
export class AdministrativeOperationModule {}
