import { WIDGET_COMMUNICATION_ACTIONS } from '../constants/communications';

// Host-owned release IDs, never a widget-supplied payload or context field.
const CHAT_RELEASE = /^widget-chat-\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const NOTIFICATION_RELEASE =
   /^widget-notifications-\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

export function isCommunicationAction(action: string): boolean {
   return (
      action.startsWith('portal.communication.') ||
      action.startsWith('portal.notifications.') ||
      action.startsWith('portal.chat.')
   );
}

export function assertCommunicationActionSource(
   action: string,
   sourceServiceId: string | undefined
): void {
   const allowed =
      typeof sourceServiceId === 'string' &&
      (((action === WIDGET_COMMUNICATION_ACTIONS.messages ||
         action === WIDGET_COMMUNICATION_ACTIONS.send) &&
         matchesRelease(CHAT_RELEASE, sourceServiceId)) ||
         ((action === WIDGET_COMMUNICATION_ACTIONS.notifications ||
            action === WIDGET_COMMUNICATION_ACTIONS.read) &&
            matchesRelease(NOTIFICATION_RELEASE, sourceServiceId)));
   if (!allowed) throw new Error('communication_source_forbidden');
}

export function assertCommunicationSubscriptionSource(
   action: string,
   sourceServiceId: string | undefined
): void {
   if (
      action !== WIDGET_COMMUNICATION_ACTIONS.event ||
      typeof sourceServiceId !== 'string' ||
      (!matchesRelease(CHAT_RELEASE, sourceServiceId) &&
         !matchesRelease(NOTIFICATION_RELEASE, sourceServiceId))
   ) {
      throw new Error('communication_source_forbidden');
   }
}

export function canReceiveCommunicationEvent(
   sourceServiceId: string,
   payload: unknown
): boolean {
   if (typeof payload !== 'object' || payload === null) return false;
   const event = payload as Record<string, unknown>;
   return (
      event['version'] === 1 &&
      ((matchesRelease(CHAT_RELEASE, sourceServiceId) &&
         event['type'] === 'chat.message.created') ||
         (matchesRelease(NOTIFICATION_RELEASE, sourceServiceId) &&
            (event['type'] === 'notification.created' ||
               event['type'] === 'notification.read')))
   );
}

function matchesRelease(pattern: RegExp, source: string): boolean {
   return pattern.exec(source)?.[0] === source;
}
