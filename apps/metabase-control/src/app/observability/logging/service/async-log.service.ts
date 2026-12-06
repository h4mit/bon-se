import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { logRecord, writeLogRecord } from '../helper/log-record';
import type { LogEvent, QueuedLog } from '../types/log-event.types';

/**
 * Emits ECS JSON Lines for the container runtime to collect.
 * External log transports are infrastructure concerns and are not loaded by
 * metabase-control.
 */
@Injectable()
export class AsyncLogService implements OnModuleDestroy {
   private readonly queue: QueuedLog[] = [];
   private scheduled = false;

   /** The record is built here: a later flush runs outside the request. */
   enqueue(event: LogEvent): void {
      const { type, level, at, message, payload, ...fields } = event;
      this.queue.push({
         level,
         record: logRecord({
            timestamp: at,
            level,
            dataset: `metabase.${type}`,
            message: { ...payload, ...fields, event: message, message }
         })
      });
      if (!this.scheduled) {
         this.scheduled = true;
         setImmediate(() => this.flush());
      }
   }

   onModuleDestroy(): void {
      this.flush();
   }

   private flush(): void {
      this.scheduled = false;
      const batch = this.queue.splice(0, 200);
      for (const { level, record } of batch) {
         writeLogRecord(
            level === 'error' ? process.stderr : process.stdout,
            record
         );
      }
      if (this.queue.length > 0 && !this.scheduled) {
         this.scheduled = true;
         setImmediate(() => this.flush());
      }
   }
}
