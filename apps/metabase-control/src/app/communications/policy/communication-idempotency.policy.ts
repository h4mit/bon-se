import type { PortalEvent } from '@metabase-workspace/control/contracts';
import type { AppendCommunication } from '../types/communications.types';

export function matchesCommunication(
   existing: PortalEvent,
   input: AppendCommunication
): boolean {
   return (
      existing.type === input.type &&
      existing.data.text === input.data.text &&
      existing.data.title === input.data.title &&
      existing.data.sender === input.data.sender &&
      existing.data.conversationId === input.data.conversationId &&
      existing.data.notificationId === input.data.notificationId
   );
}
