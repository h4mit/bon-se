import type {
   ServiceAccessPolicy,
   ServiceContractChanges
} from './types/service-contract.repository.types';
import type { ServiceContract } from '@metabase-workspace/control/contracts';
import type { ServiceContractEntity } from '../schema/index';

/** Backend services widgets may call, and the widgets that own them. */
export abstract class ServiceContractRepository {
   abstract list(): Promise<ServiceContractEntity[]>;

   abstract find(serviceKey: string): Promise<ServiceContractEntity | null>;

   /** @throws NotFoundException for an unknown service. */
   abstract get(serviceKey: string): Promise<ServiceContractEntity>;

   /** Owner widgets and allowed methods across a microservice's contracts. */
   abstract activePolicyForService(
      microserviceKey: string
   ): Promise<ServiceAccessPolicy | null>;

   /** @throws ConflictException `service_exists` when the key is taken. */
   abstract create(contract: ServiceContract): Promise<void>;

   /** Applies only the given fields; null when the contract is absent. */
   abstract update(
      serviceKey: string,
      changes: ServiceContractChanges
   ): Promise<ServiceContractEntity | null>;

   abstract delete(serviceKey: string): Promise<boolean>;

   /**
    * Adds a widget to the owners of the given services, keeping owners that
    * were assigned manually; returns how many contracts gained the widget.
    */
   abstract addOwner(serviceKeys: string[], widgetId: string): Promise<number>;

   /** Number of contracts that expose the given microservice. */
   abstract countForMicroservice(microserviceKey: string): Promise<number>;

   abstract isWidgetInUse(widgetId: string): Promise<boolean>;
}
