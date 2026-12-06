import { Logger } from '@nestjs/common';
import { EcsConsoleLogger } from '../service/ecs-console.logger';

describe('EcsConsoleLogger', () => {
   afterEach(() => {
      jest.restoreAllMocks();
      Logger.overrideLogger(new EcsConsoleLogger());
   });

   function line(write: jest.SpyInstance): Record<string, unknown> {
      const text = String(write.mock.calls[0]?.[0]);
      expect(text.trimEnd()).not.toContain('\n');
      expect(text).not.toContain('\u001b[');
      return JSON.parse(text) as Record<string, unknown>;
   }

   it('writes a Nest Logger object as one uncolored line', () => {
      const stdout = jest
         .spyOn(process.stdout, 'write')
         .mockImplementation(() => true);
      Logger.overrideLogger(new EcsConsoleLogger());

      new Logger('CsrfGuard').warn({
         event: 'csrf.rejected',
         hasCookie: true
      });

      expect(line(stdout)).toMatchObject({
         log: { level: 'warn', logger: 'CsrfGuard' },
         message: 'csrf.rejected',
         event: { action: 'csrf.rejected' },
         metabase: { hasCookie: true }
      });
   });

   it('writes an error with its stack to stderr', () => {
      const stderr = jest
         .spyOn(process.stderr, 'write')
         .mockImplementation(() => true);
      Logger.overrideLogger(new EcsConsoleLogger());

      new Logger('Bootstrap').error('failed', 'Error: failed\n    at x');

      expect(line(stderr)).toMatchObject({
         log: { level: 'error', logger: 'Bootstrap' },
         message: 'failed',
         error: { stack_trace: 'Error: failed\n    at x' }
      });
   });
});
