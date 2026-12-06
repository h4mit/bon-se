import {
   Injectable,
   Logger,
   type OnApplicationShutdown,
   type OnModuleInit
} from '@nestjs/common';
import { createClient } from 'redis';
import type { Subject, Observable } from 'rxjs';
import { createCommunicationChanges } from '../helper/communication-state';
import { requiredEnvironmentVariable } from '../../../config/environment-variable';
import type { CommunicationOwner } from '../types/communications.types';

@Injectable()
export class CommunicationBus implements OnModuleInit, OnApplicationShutdown {
   private readonly publisher = createClient({
      url: requiredEnvironmentVariable('REDIS_URL'),
      disableOfflineQueue: true,
      socket: { connectTimeout: 2500, reconnectStrategy: false }
   });
   private readonly subscriber = this.publisher.duplicate();
   private readonly channel = `${requiredEnvironmentVariable('METABASE_ENVIRONMENT')}:portal-communications:v1`;
   private readonly changed: Subject<string>;
   get changes(): Observable<string> {
      return this.changed.asObservable();
   }
   private subscribed = false;
   private connecting: Promise<void> | undefined;
   constructor(private readonly logger: Logger) {
      this.changed = createCommunicationChanges();
      this.subscriber.on('end', () => {
         this.subscribed = false;
      });
      for (const client of [this.publisher, this.subscriber]) {
         client.on('error', () =>
            this.logger.warn({
               event: 'communication_bus_unavailable',
               dependency: 'redis'
            })
         );
      }
   }
   async onModuleInit(): Promise<void> {
      try {
         await this.connect();
      } catch {
         this.logger.warn({
            event: 'communication_bus_start_failed',
            dependency: 'redis'
         });
      }
   }
   onApplicationShutdown(): void {
      this.changed.complete();
      for (const client of [this.publisher, this.subscriber]) {
         if (client.isOpen) client.destroy();
      }
   }
   key(owner: CommunicationOwner): string {
      return `${owner.portalName}:${owner.userId}`;
   }
   async publish(owner: CommunicationOwner): Promise<void> {
      await this.connect();
      await this.publisher
         .withCommandOptions({ timeout: 2500 })
         .publish(this.channel, this.key(owner));
   }
   private async connect(): Promise<void> {
      if (!this.connecting) {
         this.connecting = this.open().finally(() => {
            this.connecting = undefined;
         });
      }
      await this.connecting;
   }
   private async open(): Promise<void> {
      if (!this.publisher.isOpen) await this.publisher.connect();
      if (!this.subscriber.isOpen) {
         await this.subscriber.connect();
      }
      if (!this.subscribed) {
         await this.subscriber.subscribe(this.channel, key =>
            this.changed.next(key)
         );
         this.subscribed = true;
      }
   }
}
