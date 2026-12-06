import type {
   AdminService,
   AdminServiceInput
} from '@metabase-workspace/control/contracts';
import type { MicroserviceTarget } from '../../service-registry/repository/types/service-registry.repository.types';
import type { MicroserviceEntity } from '../../service-registry/schema/index';
import type { ServiceContractEntity } from '../../widgets/schema/index';

/** Joins a contract with its upstream target into the administered view. */
export function toAdminService(
   contract: ServiceContractEntity,
   target: MicroserviceEntity | null | undefined
): AdminService {
   return {
      key: contract.serviceKey,
      microserviceKey: contract.microserviceKey,
      url: target?.url ?? '',
      ...(target?.port === undefined ? {} : { port: target.port }),
      methods: contract.methods ?? [],
      labelFa: contract.labelFa,
      labelEn: contract.labelEn,
      descriptionFa: contract.descriptionFa ?? '',
      descriptionEn: contract.descriptionEn ?? '',
      ownerWidgetIds: contract.ownerWidgetIds ?? [],
      status: contract.status,
      refreshesSession: contract.refreshesSession === true
   };
}

export function targetOf(input: {
   url: string;
   port?: number | null;
}): MicroserviceTarget {
   return {
      url: input.url,
      ...(input.port === undefined || input.port === null
         ? {}
         : { port: input.port })
   };
}

export function contractOf(input: AdminServiceInput) {
   return {
      serviceKey: input.key,
      microserviceKey: input.key,
      methods: input.methods,
      labelFa: input.labelFa,
      labelEn: input.labelEn,
      descriptionFa: input.descriptionFa ?? '',
      descriptionEn: input.descriptionEn ?? '',
      ownerWidgetIds: [],
      status: 'active' as const,
      refreshesSession: input.refreshesSession ?? false
   };
}
