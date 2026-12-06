import {
   HttpException,
   Injectable,
   Logger,
   type OnModuleDestroy
} from '@nestjs/common';
import type { Response } from 'express';
import { once } from 'node:events';
import { currentRequestId } from '../../observability/request-context/middleware/request-context.middleware';
import { createStreamConnections } from '../helper/communication-state';
import { CommunicationRepository } from '../repository/communication.repository';
import type {
   CommunicationOwner,
   CommunicationRequest
} from '../types/communications.types';
import { CommunicationService } from './communication.service';
import { CommunicationBus } from './communication-bus.service';

@Injectable()
export class CommunicationStream implements OnModuleDestroy {
   private connectionCount = 0;
   private readonly connections: Map<string, Set<AbortController>>;
   constructor(
      private readonly events: CommunicationRepository,
      private readonly service: CommunicationService,
      private readonly bus: CommunicationBus,
      private readonly logger: Logger
   ) {
      this.connections = createStreamConnections();
   }
   onModuleDestroy(): void {
      for (const connections of this.connections.values())
         for (const controller of connections) controller.abort();
   }
   async serve(
      request: CommunicationRequest,
      response: Response,
      owner: CommunicationOwner,
      after: number
   ): Promise<void> {
      if (response.destroyed || response.writableEnded) return undefined;
      const key = this.bus.key(owner);
      const connections =
         this.connections.get(key) ?? new Set<AbortController>();
      if (connections.size >= 6 || this.connectionCount >= 1000) {
         throw new HttpException('realtime_connection_limit', 429);
      } else {
         const abort = new AbortController();
         connections.add(abort);
         this.connectionCount += 1;
         this.connections.set(key, connections);
         const close = (): void => abort.abort();
         response.once('close', close);
         const lifetime = setTimeout(close, 90000);
         let wake: (() => void) | undefined;
         const subscription = this.bus.changes.subscribe(changed => {
            if (changed === key) wake?.();
         });
         try {
            response.set({
               'Content-Type': 'text/event-stream',
               'Cache-Control': 'no-store, no-transform',
               'X-Accel-Buffering': 'no'
            });
            response.flushHeaders();
            let cursor = after;
            while (!abort.signal.aborted) {
               await this.service.owner(request);
               const page = await this.events.list(owner, cursor);
               for (const event of page.items) {
                  if (!abort.signal.aborted) {
                     await this.write(
                        response,
                        `id: ${event.cursor}\nevent: portal.event.v1\ndata: ${JSON.stringify(event)}\n\n`,
                        abort.signal
                     );
                     cursor = event.cursor;
                  }
               }
               if (!page.hasMore && !abort.signal.aborted) {
                  await this.write(response, ': heartbeat\n\n', abort.signal);
                  await new Promise<void>(resolve => {
                     const done = (): void => {
                        clearTimeout(timer);
                        abort.signal.removeEventListener('abort', done);
                        wake = undefined;
                        resolve();
                     };
                     const timer = setTimeout(done, 15000);
                     wake = done;
                     abort.signal.addEventListener('abort', done, {
                        once: true
                     });
                     if (abort.signal.aborted) done();
                  });
               }
            }
         } catch {
            // The client resumes from its cursor. Never expose exception messages after headers.
            this.logger.debug({
               event: 'communication_stream_closed',
               requestId: currentRequestId(),
               dependency: 'session/mongo/socket'
            });
         } finally {
            clearTimeout(lifetime);
            abort.abort();
            subscription.unsubscribe();
            response.removeListener('close', close);
            connections.delete(abort);
            this.connectionCount -= 1;
            if (connections.size === 0) this.connections.delete(key);
            if (response.writableLength > 0 && !response.destroyed) {
               response.destroy();
            } else {
               response.end();
            }
         }
      }
   }
   private async write(
      response: Response,
      frame: string,
      signal: AbortSignal
   ): Promise<void> {
      if (!response.write(frame)) {
         const timeout = AbortSignal.timeout(10000);
         await once(response, 'drain', {
            signal: AbortSignal.any([signal, timeout])
         });
      }
   }
}
