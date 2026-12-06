import type { MicroserviceTarget } from './types/service-registry.repository.types';
import type { MicroserviceEntity } from '../schema/index';

/** Upstream microservices the proxy forwards widget requests to. */
export abstract class ServiceRegistryRepository {
   abstract microservice(key: string): Promise<MicroserviceEntity | null>;

   abstract microservices(): Promise<MicroserviceEntity[]>;

   /** @throws ConflictException `service_exists` when the key is taken. */
   abstract createMicroservice(
      key: string,
      target: MicroserviceTarget
   ): Promise<void>;

   /** Replaces the target of an existing microservice; false when absent. */
   abstract setMicroservice(
      key: string,
      target: MicroserviceTarget
   ): Promise<boolean>;

   abstract deleteMicroservice(key: string): Promise<boolean>;
}
