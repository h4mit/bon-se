import { Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ObjectStorageService } from './object-storage/service/object-storage.service';
import { RedisJsonCacheService } from './cache/service/redis-json-cache.service';
import {
   ObjectAssetEntity,
   ObjectAssetSchema
} from './object-storage/schema/object-asset.schema';
import { ObjectAssetRepository } from './object-storage/repository/object-asset.repository';
import { ObjectAssetRepositoryImpl } from './object-storage/repository/object-asset.repository.impl';
import { S3Client } from '@aws-sdk/client-s3';
import {
   createS3Client,
   S3ObjectClient
} from './object-storage/client/s3-object.client';
import {
   ReferenceCoordinationEntity,
   ReferenceCoordinationSchema
} from './reference-consistency/schema/reference-coordination.schema';
import { ReferenceConsistencyRepository } from './reference-consistency/repository/reference-consistency.repository';
import { ReferenceConsistencyRepositoryImpl } from './reference-consistency/repository/reference-consistency.repository.impl';
import { AdministrativeOperationModule } from './administrative-operation/administrative-operation.module';

@Module({
   imports: [
      AdministrativeOperationModule,
      MongooseModule.forFeature([
         { name: ObjectAssetEntity.name, schema: ObjectAssetSchema },
         {
            name: ReferenceCoordinationEntity.name,
            schema: ReferenceCoordinationSchema
         }
      ])
   ],
   providers: [
      {
         provide: ObjectAssetRepository,
         useClass: ObjectAssetRepositoryImpl
      },
      {
         provide: ReferenceConsistencyRepository,
         useClass: ReferenceConsistencyRepositoryImpl
      },
      { provide: S3Client, useFactory: createS3Client },
      Logger,
      ObjectStorageService,
      RedisJsonCacheService,
      S3ObjectClient
   ],
   exports: [
      AdministrativeOperationModule,
      ObjectStorageService,
      RedisJsonCacheService,
      ReferenceConsistencyRepository,
      S3ObjectClient
   ]
})
export class SharedModule {}
