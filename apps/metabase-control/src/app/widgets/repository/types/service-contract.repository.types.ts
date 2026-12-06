import type { ServiceContract } from '@metabase-workspace/control/contracts';

export interface ServiceAccessPolicy {
   widgetIds: string[];
   methods: string[];
   /** Any active contract asks to reissue the token after a change. */
   refreshesSession: boolean;
}

/** Fields of a contract an administrator may change after creation. */
export type ServiceContractChanges = Partial<
   Omit<ServiceContract, 'serviceKey' | 'microserviceKey'>
>;
