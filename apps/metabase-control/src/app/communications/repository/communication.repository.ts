import type {
   PortalEventPage,
   PortalEvent,
   PortalEventType
} from '@metabase-workspace/control/contracts';
import type {
   AppendCommunication,
   CommunicationOwner,
   PendingCommunication
} from '../types/communications.types';
export abstract class CommunicationRepository {
   abstract append(
      owner: CommunicationOwner,
      input: AppendCommunication
   ): Promise<PortalEvent>;
   abstract list(
      owner: CommunicationOwner,
      after: number,
      type?: PortalEventType,
      conversationId?: string
   ): Promise<PortalEventPage>;
   abstract markRead(
      owner: CommunicationOwner,
      id: string
   ): Promise<PortalEvent>;
   abstract pending(): Promise<PendingCommunication[]>;
   abstract published(id: string): Promise<void>;
   abstract targetExists(owner: CommunicationOwner): Promise<boolean>;
}
