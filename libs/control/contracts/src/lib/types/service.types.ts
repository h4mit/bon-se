import type { ServiceContractStatus } from '../widgets/types/widget.types';
import type { SERVICE_METHODS } from '../services/service.types';
import type { SERVICE_WRITABLE_STATUSES } from '../services/service.types';

export type ServiceMethod = (typeof SERVICE_METHODS)[number];

export type ServiceWritableStatus = (typeof SERVICE_WRITABLE_STATUSES)[number];

/**
 * A backend service as administrators see it: the upstream target widgets
 * reach through the proxy together with the contract that governs access.
 */
export interface AdminService {
   key: string;
   microserviceKey: string;
   /** Empty when the contract points at a microservice that no longer exists. */
   url: string;
   port?: number;
   methods: string[];
   previewPath?: string;
   labelFa: string;
   labelEn: string;
   descriptionFa: string;
   descriptionEn: string;
   ownerWidgetIds: string[];
   status: ServiceContractStatus;
   /** Successful changes through it reissue the user's access token. */
   refreshesSession: boolean;
}

export interface AdminServicePreview {
   status: number;
   elapsedMs: number;
   data: Record<string, unknown>;
}

export interface AdminServiceInput {
   key: string;
   url: string;
   port?: number;
   methods: ServiceMethod[];
   labelFa: string;
   labelEn: string;
   descriptionFa?: string;
   descriptionEn?: string;
   refreshesSession?: boolean;
}

/** Partial update; `port: null` removes a port override. */
export interface AdminServiceUpdate {
   url?: string;
   port?: number | null;
   methods?: ServiceMethod[];
   labelFa?: string;
   labelEn?: string;
   descriptionFa?: string;
   descriptionEn?: string;
   refreshesSession?: boolean;
}
