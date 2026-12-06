import type { KycLevel } from '@metabase-workspace/control/contracts';

export interface ServiceCategoryCacheScope {
   portalName: string;
   lang: string;
   channel: string;
   userScope: string | null;
   roles: string[];
   permissions: string[];
   kycLevel?: KycLevel;
}
