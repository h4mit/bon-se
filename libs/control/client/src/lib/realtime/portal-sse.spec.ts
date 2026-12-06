import { parsePortalEvent, readPortalEvents } from './portal-sse';
const event = {
   version: 1,
   id: 'event-1',
   cursor: 1,
   type: 'chat.message.created',
   occurredAt: '2026-10-28T00:00:00Z',
   data: { text: 'سلام', conversationId: 'bot', sender: 'agent' }
};
const frame = `id: 1\nevent: portal.event.v1\ndata: ${JSON.stringify(event)}\n\n`;
describe('portal SSE framing', () => {
   afterEach(() => vi.unstubAllGlobals());
   it('accepts the versioned event and ignores heartbeats', () => {
      expect(parsePortalEvent(frame)).toEqual(event);
      expect(parsePortalEvent(': heartbeat')).toBeUndefined();
      expect(parsePortalEvent(frame.replaceAll('\n', '\r\n'))).toEqual(event);
   });
   it('rejects an invalid cursor or payload', () => {
      expect(() => parsePortalEvent(frame.replace('id: 1', 'id: 2'))).toThrow(
         'invalid_realtime_cursor'
      );
      expect(() =>
         parsePortalEvent(frame.replace('"version":1', '"version":2'))
      ).toThrow('invalid_realtime_event');
   });
   it('reads fragmented UTF-8 frames, bypasses the service worker and releases the reader', async () => {
      const bytes = new TextEncoder().encode(frame);
      const chunks = [...bytes].map(byte => Uint8Array.of(byte));
      const cancel = vi.fn();
      const releaseLock = vi.fn();
      const read = vi.fn(async () =>
         chunks.length
            ? { value: chunks.shift(), done: false }
            : { value: undefined, done: true }
      );
      const fetchMock = vi.fn().mockResolvedValue({
         ok: true,
         headers: new Headers({ 'content-type': 'text/event-stream' }),
         body: {
            getReader: () => ({
               read,
               cancel: async () => cancel(),
               releaseLock
            })
         }
      });
      vi.stubGlobal('fetch', fetchMock);
      const receive = vi.fn();
      await readPortalEvents(
         '/api/stream',
         {},
         new AbortController().signal,
         receive
      );
      expect(receive).toHaveBeenCalledExactlyOnceWith(event);
      expect(fetchMock.mock.calls[0][1]).toMatchObject({
         credentials: 'same-origin',
         cache: 'no-store',
         headers: { 'ngsw-bypass': 'true' }
      });
      expect(cancel).toHaveBeenCalledOnce();
      expect(releaseLock).toHaveBeenCalledOnce();
   });
});
