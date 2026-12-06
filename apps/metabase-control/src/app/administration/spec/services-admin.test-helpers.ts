import { ConflictException, type Logger } from '@nestjs/common';
import type { AdminServiceInput } from '@metabase-workspace/control/contracts';
import type { ServiceRegistryRepository } from '../../service-registry/repository/service-registry.repository';
import type { MicroserviceTarget } from '../../service-registry/repository/types/service-registry.repository.types';
import type { MicroserviceEntity } from '../../service-registry/schema/index';
import type { ServiceContractRepository } from '../../widgets/repository/service-contract.repository';
import type { ServiceContractChanges } from '../../widgets/repository/types/service-contract.repository.types';
import type { WidgetReleaseRepository } from '../../widgets/repository/widget-release.repository';
import type { ServiceContractEntity } from '../../widgets/schema/index';
import { ServiceContractService } from '../../widgets/service/service-contract.service';
import { ServicesAdminService } from '../service/services-admin.service';

/** In-memory registry with the same conflict semantics as MongoDB. */
export class FakeRegistry implements ServiceRegistryRepository {
   readonly rows = new Map<string, MicroserviceEntity>();

   microservice(key: string): Promise<MicroserviceEntity | null> {
      return Promise.resolve(this.rows.get(key) ?? null);
   }

   microservices(): Promise<MicroserviceEntity[]> {
      return Promise.resolve([...this.rows.values()]);
   }

   createMicroservice(key: string, target: MicroserviceTarget): Promise<void> {
      if (this.rows.has(key)) throw new ConflictException('service_exists');
      this.rows.set(key, { key, ...target });
      return Promise.resolve();
   }

   setMicroservice(key: string, target: MicroserviceTarget): Promise<boolean> {
      if (!this.rows.has(key)) return Promise.resolve(false);
      this.rows.set(key, { key, ...target });
      return Promise.resolve(true);
   }

   deleteMicroservice(key: string): Promise<boolean> {
      return Promise.resolve(this.rows.delete(key));
   }
}

/** In-memory contracts; `failNextCreate` simulates a write failure. */
export class FakeContracts implements ServiceContractRepository {
   readonly rows = new Map<string, ServiceContractEntity>();
   failNextCreate = false;

   list(): Promise<ServiceContractEntity[]> {
      return Promise.resolve([...this.rows.values()]);
   }

   find(serviceKey: string): Promise<ServiceContractEntity | null> {
      return Promise.resolve(this.rows.get(serviceKey) ?? null);
   }

   get(serviceKey: string): Promise<ServiceContractEntity> {
      const row = this.rows.get(serviceKey);
      if (!row) throw new Error('service_contract_not_found');
      return Promise.resolve(row);
   }

   activePolicyForService(): Promise<null> {
      return Promise.resolve(null);
   }

   create(contract: ServiceContractEntity): Promise<void> {
      if (this.failNextCreate) {
         this.failNextCreate = false;
         return Promise.reject(new Error('write failed'));
      }
      if (this.rows.has(contract.serviceKey))
         throw new ConflictException('service_exists');
      this.rows.set(contract.serviceKey, { ...contract });
      return Promise.resolve();
   }

   update(
      serviceKey: string,
      changes: ServiceContractChanges
   ): Promise<ServiceContractEntity | null> {
      const row = this.rows.get(serviceKey);
      if (!row) return Promise.resolve(null);
      const next = { ...row, ...changes };
      this.rows.set(serviceKey, next);
      return Promise.resolve(next);
   }

   delete(serviceKey: string): Promise<boolean> {
      return Promise.resolve(this.rows.delete(serviceKey));
   }

   addOwner(serviceKeys: string[], widgetId: string): Promise<number> {
      let changed = 0;
      for (const key of serviceKeys) {
         const row = this.rows.get(key);
         if (row && !row.ownerWidgetIds.includes(widgetId)) {
            row.ownerWidgetIds = [...row.ownerWidgetIds, widgetId];
            changed++;
         }
      }
      return Promise.resolve(changed);
   }

   countForMicroservice(microserviceKey: string): Promise<number> {
      return Promise.resolve(
         [...this.rows.values()].filter(
            row => row.microserviceKey === microserviceKey
         ).length
      );
   }

   isWidgetInUse(widgetId: string): Promise<boolean> {
      return Promise.resolve(
         [...this.rows.values()].some(row =>
            row.ownerWidgetIds.includes(widgetId)
         )
      );
   }
}

export function serviceInput(
   overrides: Partial<AdminServiceInput> = {}
): AdminServiceInput {
   return {
      key: 'metamore',
      url: 'http://metamore.fam724.ir',
      methods: ['GET', 'POST'],
      labelFa: 'متامور',
      labelEn: 'Metamore',
      ...overrides
   };
}

export function contractRow(
   overrides: Partial<ServiceContractEntity> = {}
): ServiceContractEntity {
   return {
      serviceKey: 'metamore',
      microserviceKey: 'metamore',
      methods: ['GET'],
      labelFa: 'متامور',
      labelEn: 'Metamore',
      descriptionFa: 'توضیح',
      descriptionEn: 'Description',
      ownerWidgetIds: [],
      status: 'active',
      ...overrides
   };
}

export function createServicesAdmin(releasedWidgetIds: string[] = []) {
   const registry = new FakeRegistry();
   const contracts = new FakeContracts();
   const logger = {
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn()
   } as unknown as Logger;
   const releases = {
      list: jest.fn(() =>
         Promise.resolve(releasedWidgetIds.map(widgetId => ({ widgetId })))
      )
   } as unknown as WidgetReleaseRepository;
   const consistency = {
      withActive: jest.fn(
         (_keys: readonly string[], work: () => Promise<unknown>) => work()
      )
   };
   const service = new ServicesAdminService(
      registry,
      contracts,
      new ServiceContractService(contracts, logger),
      releases,
      consistency as never,
      logger
   );
   return { service, registry, contracts, logger };
}
