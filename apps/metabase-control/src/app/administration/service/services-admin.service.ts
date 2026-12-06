import {
   BadRequestException,
   ConflictException,
   Injectable,
   Logger,
   NotFoundException
} from '@nestjs/common';
import {
   type AdminService,
   type AdminServiceInput,
   type AdminServiceUpdate,
   isReservedServiceKey,
   type ServiceWritableStatus
} from '@metabase-workspace/control/contracts';
import { ServiceRegistryRepository } from '../../service-registry/repository/service-registry.repository';
import type { MicroserviceEntity } from '../../service-registry/schema/index';
import { ServiceContractRepository } from '../../widgets/repository/service-contract.repository';
import { WidgetReleaseRepository } from '../../widgets/repository/widget-release.repository';
import type { ServiceContractEntity } from '../../widgets/schema/index';
import { ServiceContractService } from '../../widgets/service/service-contract.service';
import {
   contractOf,
   targetOf,
   toAdminService
} from '../helper/admin-service.mapper';
import { ReferenceConsistencyRepository } from '../../shared/reference-consistency/repository/reference-consistency.repository';
import { widgetReferenceKey } from '../../shared/reference-consistency/helper/reference-resource-key';

/**
 * Administers a service as one unit: its upstream target (microservice) and
 * its access contract. MongoDB may run without a replica set, so writes are
 * ordered to leave at most an orphaned target, which `create` adopts again,
 * and never a contract the proxy would resolve to a missing target.
 */
@Injectable()
export class ServicesAdminService {
   constructor(
      private readonly registry: ServiceRegistryRepository,
      private readonly contracts: ServiceContractRepository,
      private readonly contractRules: ServiceContractService,
      private readonly releases: WidgetReleaseRepository,
      private readonly consistency: ReferenceConsistencyRepository,
      private readonly logger: Logger
   ) {}

   async list(): Promise<AdminService[]> {
      const [contracts, targets] = await Promise.all([
         this.contracts.list(),
         this.registry.microservices()
      ]);
      const byKey = new Map(targets.map(target => [target.key, target]));
      return contracts.map(contract =>
         toAdminService(contract, byKey.get(contract.microserviceKey))
      );
   }

   async get(key: string): Promise<AdminService> {
      const contract = await this.contract(key);
      return toAdminService(
         contract,
         await this.registry.microservice(contract.microserviceKey)
      );
   }

   /**
    * @throws BadRequestException `service_key_reserved` for an API route name.
    * @throws ConflictException `service_exists` for a key already in use.
    */
   async create(input: AdminServiceInput): Promise<AdminService> {
      if (isReservedServiceKey(input.key)) {
         throw new BadRequestException('service_key_reserved');
      }
      if (await this.contracts.find(input.key)) {
         throw new ConflictException('service_exists');
      }
      const previous = await this.adoptableTarget(input.key);
      if (previous) {
         await this.registry.setMicroservice(input.key, targetOf(input));
      } else {
         await this.registry.createMicroservice(input.key, targetOf(input));
      }
      try {
         await this.contracts.create(contractOf(input));
      } catch (error) {
         await this.restoreTarget(input.key, previous);
         throw error;
      }
      this.logger.log(`Service "${input.key}" created`);
      return this.get(input.key);
   }

   /**
    * Applies a partial update. The target is written first: a failure in
    * between leaves the old contract on a valid target and is safe to retry.
    */
   async update(
      key: string,
      changes: AdminServiceUpdate
   ): Promise<AdminService> {
      const contract = await this.contract(key);
      const { url, port, ...contractChanges } = changes;
      if (url !== undefined || port !== undefined) {
         await this.updateTarget(contract.microserviceKey, url, port);
      }
      if (Object.keys(contractChanges).length > 0) {
         await this.contracts.update(key, contractChanges);
      }
      this.logger.log(`Service "${key}" updated`);
      return this.get(key);
   }

   /**
    * Replaces the widgets allowed to call the service. A widget can only be
    * added while it has a release; removing one is always allowed.
    */
   async setWidgets(key: string, widgetIds: string[]): Promise<AdminService> {
      await this.consistency.withActive(
         widgetIds.map(widgetReferenceKey),
         async () => {
            const contract = await this.contract(key);
            const current = new Set(contract.ownerWidgetIds ?? []);
            const added = widgetIds.filter(widgetId => !current.has(widgetId));
            if (added.length > 0) {
               const known = new Set(
                  (await this.releases.list()).map(release => release.widgetId)
               );
               const unknown = added.filter(widgetId => !known.has(widgetId));
               if (unknown.length > 0) {
                  throw new BadRequestException({
                     code: 'service_widget_unknown',
                     details: unknown
                  });
               }
            }
            await this.contracts.update(key, { ownerWidgetIds: widgetIds });
         }
      );
      this.logger.log(
         `Service "${key}" widgets set to [${widgetIds.join(', ')}]`
      );
      return this.get(key);
   }

   async setStatus(
      key: string,
      status: ServiceWritableStatus
   ): Promise<AdminService> {
      await this.contract(key);
      await this.contracts.update(key, { status });
      this.logger.log(`Service "${key}" status set to ${status}`);
      return this.get(key);
   }

   /**
    * Deletes the contract, then its target unless another contract still
    * exposes it.
    * @throws BadRequestException `service_has_widgets` while widgets own it.
    */
   async delete(key: string): Promise<void> {
      const contract = await this.contract(key);
      await this.contractRules.delete(key);
      const { microserviceKey } = contract;
      if ((await this.contracts.countForMicroservice(microserviceKey)) === 0) {
         await this.registry.deleteMicroservice(microserviceKey);
      }
      this.logger.log(`Service "${key}" deleted`);
   }

   private async contract(key: string): Promise<ServiceContractEntity> {
      const contract = await this.contracts.find(key);
      if (!contract) throw new NotFoundException('service_not_found');
      return contract;
   }

   /**
    * An existing target with no contract is an orphan of an interrupted
    * write and may be reused; one exposed by other contracts may not.
    */
   private async adoptableTarget(
      key: string
   ): Promise<MicroserviceEntity | null> {
      const target = await this.registry.microservice(key);
      if (!target) return null;
      if ((await this.contracts.countForMicroservice(key)) > 0) {
         throw new ConflictException('service_exists');
      }
      return target;
   }

   private async restoreTarget(
      key: string,
      previous: MicroserviceEntity | null
   ): Promise<void> {
      try {
         if (previous) {
            await this.registry.setMicroservice(key, targetOf(previous));
         } else {
            await this.registry.deleteMicroservice(key);
         }
      } catch (error) {
         this.logger.error(
            `Service "${key}" target could not be rolled back; it remains as an orphan that the next create adopts (${error instanceof Error ? error.message : String(error)})`
         );
      }
   }

   private async updateTarget(
      microserviceKey: string,
      url: string | undefined,
      port: number | null | undefined
   ): Promise<void> {
      const current = await this.registry.microservice(microserviceKey);
      const next = targetOf({
         url: url ?? current?.url ?? '',
         port: port === undefined ? current?.port : port
      });
      if (!next.url) throw new BadRequestException('service_url_required');
      if (current) {
         await this.registry.setMicroservice(microserviceKey, next);
      } else {
         await this.registry.createMicroservice(microserviceKey, next);
      }
   }
}
