import type { AuthRequest } from '../../auth/session/types/auth-request.types';
import type {
   PortalCommunicationPayload,
   PortalEventType
} from '@metabase-workspace/control/contracts';
export interface CommunicationOwner {
   userId: string;
   portalName: string;
}
export interface AppendCommunication {
   type: PortalEventType;
   data: PortalCommunicationPayload;
   idempotencyKey: string;
}
export type CommunicationRequest = Pick<AuthRequest, 'cookies' | 'user'> & {
   params: { portalName: string; lang: string };
};
export interface PendingCommunication {
   id: string;
   owner: CommunicationOwner;
}
