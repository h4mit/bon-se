import {
   Injectable,
   Logger,
   type OnModuleInit,
   type OnModuleDestroy
} from '@nestjs/common';
import { CommunicationRepository } from '../repository/communication.repository';
import { CommunicationBus } from './communication-bus.service';
@Injectable()
export class CommunicationOutbox implements OnModuleInit, OnModuleDestroy {
   private timer: ReturnType<typeof setTimeout> | undefined;
   private stopped = false;
   private active: Promise<void> | undefined;
   constructor(
      private readonly events: CommunicationRepository,
      private readonly bus: CommunicationBus,
      private readonly logger: Logger
   ) {}
   onModuleInit(): void {
      this.schedule();
   }
   async onModuleDestroy(): Promise<void> {
      this.stopped = true;
      clearTimeout(this.timer);
      await this.active;
   }
   private schedule(): void {
      if (!this.stopped) {
         this.timer = setTimeout(() => {
            this.active = this.flush().finally(() => this.schedule());
         }, 1000);
         this.timer.unref();
      }
   }
   async flush(): Promise<void> {
      try {
         for (const event of await this.events.pending()) {
            await this.bus.publish(event.owner);
            await this.events.published(event.id);
         }
      } catch {
         this.logger.warn({
            event: 'communication_outbox_retry',
            dependency: 'mongo/redis'
         });
      }
   }
}
