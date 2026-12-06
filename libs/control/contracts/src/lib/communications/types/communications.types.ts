export type PortalEventType =
   'notification.created' | 'notification.read' | 'chat.message.created';
export interface PortalCommunicationPayload {
   text: string;
   title?: string;
   sender?: 'user' | 'agent';
   notificationId?: string;
   conversationId?: string;
}
export interface PortalEvent {
   version: 1;
   id: string;
   cursor: number;
   type: PortalEventType;
   occurredAt: string;
   data: PortalCommunicationPayload;
   readAt?: string;
}
export interface PortalEventPage {
   items: PortalEvent[];
   cursor: number;
   hasMore: boolean;
}
export interface SendPortalMessage {
   text: string;
   idempotencyKey: string;
}
export interface CreatePortalNotification extends SendPortalMessage {
   title: string;
}
