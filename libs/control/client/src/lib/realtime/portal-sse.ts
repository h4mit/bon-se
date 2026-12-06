import type { PortalEvent } from '@metabase-workspace/control/contracts';

/** The host owns this transport: fetch streams are not handled by Angular HTTP interceptors. */
export async function readPortalEvents(
   url: string,
   headers: Record<string, string>,
   signal: AbortSignal,
   onEvent: (event: PortalEvent) => void,
   onActivity: () => void = () => undefined
): Promise<void> {
   const response = await fetch(url, {
      headers: {
         ...headers,
         Accept: 'text/event-stream',
         'ngsw-bypass': 'true'
      },
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal
   });
   if (
      !response.ok ||
      !response.headers.get('content-type')?.startsWith('text/event-stream') ||
      !response.body
   )
      throw new Error('realtime_connection_failed');
   const reader = response.body.getReader();
   const decoder = new TextDecoder();
   let buffer = '';
   try {
      let done = false;
      while (!done && !signal.aborted) {
         const chunk = await reader.read();
         onActivity();
         done = chunk.done;
         buffer += decoder.decode(chunk.value, { stream: !done });
         let boundary = /\r?\n\r?\n/.exec(buffer);
         while (boundary) {
            const frame = buffer.slice(0, boundary.index);
            if (frame.length > 65536)
               throw new Error('realtime_frame_too_large');
            const event = parsePortalEvent(frame);
            if (event) onEvent(event);
            buffer = buffer.slice(boundary.index + boundary[0].length);
            boundary = /\r?\n\r?\n/.exec(buffer);
         }
         if (buffer.length > 65536) throw new Error('realtime_frame_too_large');
      }
   } finally {
      await reader.cancel().catch(() => undefined);
      reader.releaseLock();
   }
}

export function parsePortalEvent(frame: string): PortalEvent | undefined {
   const lines = frame.split(/\r?\n/);
   const type = lines
      .find(line => line.startsWith('event:'))
      ?.slice(6)
      .trim();
   if (type !== 'portal.event.v1') return undefined;
   const value: unknown = JSON.parse(
      lines
         .filter(line => line.startsWith('data:'))
         .map(line => line.slice(5).trimStart())
         .join('\n')
   );
   if (typeof value !== 'object' || value === null)
      throw new Error('invalid_realtime_event');
   const event = value as Partial<PortalEvent>;
   if (
      event.version !== 1 ||
      typeof event.id !== 'string' ||
      !Number.isSafeInteger(event.cursor) ||
      Number(event.cursor) < 1 ||
      ![
         'notification.created',
         'notification.read',
         'chat.message.created'
      ].includes(event.type ?? '') ||
      typeof event.occurredAt !== 'string' ||
      typeof event.data !== 'object' ||
      event.data === null ||
      typeof event.data.text !== 'string'
   )
      throw new Error('invalid_realtime_event');
   const cursor = lines
      .find(line => line.startsWith('id:'))
      ?.slice(3)
      .trim();
   if (cursor !== String(event.cursor))
      throw new Error('invalid_realtime_cursor');
   return event as PortalEvent;
}
