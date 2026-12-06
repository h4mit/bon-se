import { Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
   ServiceContractEntity,
   ServiceContractSchema,
   WidgetReleaseEntity,
   WidgetReleaseSchema,
   WidgetVersionEntity,
   WidgetVersionSchema
} from './schema/index';
import { ServiceContractRepository } from './repository/service-contract.repository';
import { ServiceContractRepositoryImpl } from './repository/service-contract.repository.impl';
import { ServiceContractService } from './service/service-contract.service';
import { WidgetReleaseRepository } from './repository/widget-release.repository';
import { WidgetReleaseRepositoryImpl } from './repository/widget-release.repository.impl';
import { WidgetVersionRepository } from './repository/widget-version.repository';
import { WidgetVersionRepositoryImpl } from './repository/widget-version.repository.impl';

@Module({
   imports: [
      MongooseModule.forFeature([
         { name: WidgetReleaseEntity.name, schema: WidgetReleaseSchema },
         { name: ServiceContractEntity.name, schema: ServiceContractSchema },
         { name: WidgetVersionEntity.name, schema: WidgetVersionSchema }
      ])
   ],
   providers: [
      {
         provide: ServiceContractRepository,
         useClass: ServiceContractRepositoryImpl
      },
      {
         provide: WidgetReleaseRepository,
         useClass: WidgetReleaseRepositoryImpl
      },
      {
         provide: WidgetVersionRepository,
         useClass: WidgetVersionRepositoryImpl
      },
      Logger,
      ServiceContractService
   ],
   exports: [
      ServiceContractRepository,
      ServiceContractService,
      WidgetReleaseRepository,
      WidgetVersionRepository
   ]
})
export class WidgetsModule {}
