import type { Logger } from '@nestjs/common';
import type { Response } from 'express';
import { EventEmitter } from 'node:events';
import { Subject } from 'rxjs';
import { CommunicationStream } from '../service/communication-stream.service';
import type { CommunicationRepository } from '../repository/communication.repository';
import type { CommunicationService } from '../service/communication.service';
import type { CommunicationBus } from '../service/communication-bus.service';
import type { CommunicationRequest } from '../types/communications.types';

describe('SSE cancellation and session lifetime', () => {
   const owner = { userId: 'owner', portalName: 'partner' };
   const request = {} as CommunicationRequest;
   const changes = new Subject<string>();
   const events = { list: jest.fn() };
   const service = { owner: jest.fn() };
   const bus = { key: () => 'owner', changes };
   const stream = new CommunicationStream(
      events as unknown as CommunicationRepository,
      service as unknown as CommunicationService,
      bus as unknown as CommunicationBus,
      { debug: jest.fn() } as unknown as Logger
   );
   function response(): Response {
      return Object.assign(new EventEmitter(), {
         set: jest.fn(),
         flushHeaders: jest.fn(),
         write: jest.fn(() => true),
         end: jest.fn()
      }) as unknown as Response;
   }
   beforeEach(() => {
      events.list
         .mockReset()
         .mockResolvedValue({ items: [], cursor: 0, hasMore: false });
      service.owner.mockReset().mockResolvedValue(owner);
   });
   afterEach(() => stream.onModuleDestroy());
   it('rechecks a session on wakeup and closes without exposing errors', async () => {
      const res = response();
      const waiting = new Promise<void>(resolve => {
         jest.mocked(res.write).mockImplementationOnce(() => {
            queueMicrotask(resolve);
            return true;
         });
      });
      const serving = stream.serve(request, res, owner, 0);
      await waiting;
      service.owner.mockRejectedValueOnce(
         new Error('sensitive-session-details')
      );
      changes.next('owner');
      await serving;
      expect(service.owner).toHaveBeenCalledTimes(2);
      expect(res.end).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(jest.mocked(res.write).mock.calls)).not.toContain(
         'sensitive-session-details'
      );
      expect(changes.observed).toBe(false);
   });
   it('aborts a blocked socket write and removes every listener on disconnect', async () => {
      const res = response();
      jest.mocked(res.write).mockImplementation(() => {
         queueMicrotask(() => res.emit('close'));
         return false;
      });
      await stream.serve(request, res, owner, 0);
      expect(res.end).toHaveBeenCalledTimes(1);
      expect(res.listenerCount('close')).toBe(0);
      expect(res.listenerCount('drain')).toBe(0);
      expect(changes.observed).toBe(false);
   });
   it('bounds connections per owner and closes all streams on shutdown', async () => {
      const active = Array.from({ length: 6 }, () =>
         stream.serve(request, response(), owner, 0)
      );
      await expect(stream.serve(request, response(), owner, 0)).rejects.toThrow(
         'realtime_connection_limit'
      );
      stream.onModuleDestroy();
      await Promise.all(active);
      expect(changes.observed).toBe(false);
   });
});
