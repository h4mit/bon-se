import { type Logger } from '@nestjs/common';
import { CommunicationOutbox } from '../service/communication-outbox.service';
import { type CommunicationRepository } from '../repository/communication.repository';
import { type CommunicationBus } from '../service/communication-bus.service';

describe('durable communication outbox', () => {
   const owner = { userId: 'user', portalName: 'partner' };
   const events = { pending: jest.fn(), published: jest.fn() };
   const bus = { publish: jest.fn() };
   const logs = { warn: jest.fn() };
   const outbox = new CommunicationOutbox(
      events as unknown as CommunicationRepository,
      bus as unknown as CommunicationBus,
      logs as unknown as Logger
   );
   beforeEach(() => {
      jest.clearAllMocks();
      events.pending.mockResolvedValue([{ id: 'event', owner }]);
      bus.publish.mockResolvedValue(undefined);
   });
   it('marks delivery only after Redis accepts the wakeup', async () => {
      await outbox.flush();
      expect(bus.publish).toHaveBeenCalledWith(owner);
      expect(events.published).toHaveBeenCalledWith('event');
   });
   it('retains pending events on Redis failure and retries without losing data', async () => {
      bus.publish.mockRejectedValueOnce(new Error('sensitive-upstream-body'));
      await outbox.flush();
      expect(events.published).not.toHaveBeenCalled();
      expect(JSON.stringify(logs.warn.mock.calls)).not.toContain(
         'sensitive-upstream-body'
      );
      await outbox.flush();
      expect(events.published).toHaveBeenCalledWith('event');
   });
});
