import { type ViewerClaims } from '@bon3/control-contracts';

export interface ServiceMenuRequest {
   portalName: string;
   lang: string;
   channel: string;
   claims: ViewerClaims | null;
}
