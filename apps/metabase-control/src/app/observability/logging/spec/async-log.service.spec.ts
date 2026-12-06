import { AsyncLogService } from '../service/async-log.service';

describe('AsyncLogService', () => {
   afterEach(() => {
      jest.restoreAllMocks();
   });

   it('emits info events as one ECS JSON line on stdout', async () => {
      const stdout = jest
         .spyOn(process.stdout, 'write')
         .mockImplementation(() => true);
      const service = new AsyncLogService();

      service.enqueue({
         type: 'http',
         level: 'info',
         at: '2026-08-12T00:00:00.000Z',
         message: 'request.completed',
         status: 200,
         payload: { durationMs: 12 }
      });
      await new Promise<void>(resolve => setImmediate(resolve));

      const line = String(stdout.mock.calls[0]?.[0]);
      expect(line.endsWith('\n')).toBe(true);
      expect(line.trimEnd()).not.toContain('\n');
      expect(JSON.parse(line)).toMatchObject({
         '@timestamp': '2026-08-12T00:00:00.000Z',
         log: { level: 'info' },
         message: 'request.completed',
         event: {
            action: 'request.completed',
            dataset: 'metabase.http',
            duration: 12_000_000
         },
         http: { response: { status_code: 200 } }
      });
   });

   it('flushes queued errors to stderr during shutdown', () => {
      const stderr = jest
         .spyOn(process.stderr, 'write')
         .mockImplementation(() => true);
      const service = new AsyncLogService();

      service.enqueue({
         type: 'service_error',
         level: 'error',
         at: '2026-08-12T00:00:00.000Z',
         message: 'service_unavailable'
      });
      service.onModuleDestroy();

      expect(stderr).toHaveBeenCalledTimes(1);
   });
});
