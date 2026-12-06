import { ConsoleLogger } from '@nestjs/common';
import { logRecord, writeLogRecord } from '../helper/log-record';

/** Writes every Nest `Logger` call as one uncolored ECS JSON line. */
export class EcsConsoleLogger extends ConsoleLogger {
   constructor() {
      super({ json: true, colors: false });
   }

   protected override printAsJson(
      message: unknown,
      options: {
         context: string;
         logLevel: string;
         writeStreamType?: 'stdout' | 'stderr';
         errorStack?: unknown;
      }
   ): void {
      writeLogRecord(
         process[options.writeStreamType ?? 'stdout'],
         logRecord({
            timestamp: new Date().toISOString(),
            level: options.logLevel,
            message,
            logger: options.context,
            stack:
               typeof options.errorStack === 'string'
                  ? options.errorStack
                  : undefined
         })
      );
   }
}
