import { Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RenderCacheRepositoryImpl } from './repository/render-cache.repository.impl';
import { ServiceRegistryRepositoryImpl } from './repository/service-registry.repository.impl';
import { RenderCacheRepository } from './repository/render-cache.repository';
import {
   CacheEntryEntity,
   CacheEntrySchema,
   MicroserviceEntity,
   MicroserviceSchema
} from './schema/index';
import { ServiceRegistryRepository } from './repository/service-registry.repository';

/**
 * Persistence for upstream microservices (the targets the proxy forwards to)
 * and the render cache. Shared by the portal, proxy and administration modules.
 */
@Module({
   imports: [
      MongooseModule.forFeature([
         { name: CacheEntryEntity.name, schema: CacheEntrySchema },
         { name: MicroserviceEntity.name, schema: MicroserviceSchema }
      ])
   ],
   providers: [
      {
         provide: RenderCacheRepository,
         useClass: RenderCacheRepositoryImpl
      },
      {
         provide: ServiceRegistryRepository,
         useClass: ServiceRegistryRepositoryImpl
      },
      Logger
   ],
   exports: [RenderCacheRepository, ServiceRegistryRepository]
})
export class ServiceRegistryModule {}
