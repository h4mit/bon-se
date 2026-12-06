/** Version 1 mailbox events and host operations; one host stream is shared by all widgets. */
export const WIDGET_COMMUNICATION_ACTIONS = {
   event: 'portal.communication.event.v1',
   notifications: 'portal.notifications.list.v1',
   read: 'portal.notifications.read.v1',
   messages: 'portal.chat.messages.v1',
   send: 'portal.chat.send.v1'
} as const;
