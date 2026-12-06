import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ApiResponseInterceptor } from './http-response/interceptor/api-response.interceptor';
import { AsyncLogService } from './logging/service/async-log.service';
import { HttpLogInterceptor } from './logging/interceptor/http-log.interceptor';
import { ServiceErrorFilter } from './http-response/filter/service-error.filter';
import { HealthController } from './controller/health.controller';
import { SharedModule } from '../shared/shared.module';
import { ComponentVersionRepository } from './repository/component-version.repository';
import { ComponentVersionRepositoryImpl } from './repository/component-version.repository.impl';
import { ErrorLogRepository } from './repository/error-log.repository';
import { ErrorLogRepositoryImpl } from './repository/error-log.repository.impl';
import {
   ErrorLogEntity,
   ErrorLogSchema,
   VersionEntity,
   VersionSchema
} from './schema/index';

@Module({
   imports: [
      MongooseModule.forFeature([
         { name: ErrorLogEntity.name, schema: ErrorLogSchema },
         { name: VersionEntity.name, schema: VersionSchema }
      ]),
      SharedModule
   ],
   controllers: [HealthController],
   providers: [
      { provide: APP_INTERCEPTOR, useClass: HttpLogInterceptor },
      { provide: APP_INTERCEPTOR, useClass: ApiResponseInterceptor },
      { provide: APP_FILTER, useClass: ServiceErrorFilter },
      {
         provide: ComponentVersionRepository,
         useClass: ComponentVersionRepositoryImpl
      },
      { provide: ErrorLogRepository, useClass: ErrorLogRepositoryImpl },
      AsyncLogService
   ],
   exports: [AsyncLogService, ComponentVersionRepository, ErrorLogRepository]
})
export class ObservabilityModule {}
