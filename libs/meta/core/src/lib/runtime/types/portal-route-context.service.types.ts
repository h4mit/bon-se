import type { PortalRouteContext } from '@metabase-workspace/control/contracts';

export type PortalRouteContextStatus =
   'idle' | 'ready' | 'not_found' | 'forbidden' | 'unavailable';

export interface PortalRouteAccessError {
   status: number;
   code?: string;
   message?: { fa: string; en: string };
}

export interface PortalContextEnvelope {
   data?: PortalRouteContext;
}
