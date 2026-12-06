import { type ViewerClaims } from '@metabase-workspace/control/contracts';

export interface ServiceMenuRequest {
   portalName: string;
   lang: string;
   channel: string;
   claims: ViewerClaims | null;
}
