import { effect, inject, Injectable, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { IntentBus, RuntimeConfigService } from '@metabase-workspace/meta/core';
import { PortalCommunicationsClient } from '@metabase-workspace/control/client';
import {
   WIDGET_COMMUNICATION_ACTIONS,
   assertCommunicationActionSource
} from '@metabase-workspace/meta/widget-contracts';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';

/** Scoped to the mounted Shell; no connection exists on auth screens or public anonymous pages. */
@Injectable()
export class PortalRealtime {
   private readonly runtime = inject(RuntimeConfigService);
   private readonly bus = inject(IntentBus);
   private readonly client = inject(PortalCommunicationsClient);
   private readonly auth = inject(PortalAuthService);
   constructor() {
      effect(onCleanup => {
         const enabled = this.runtime.featureEnabled('communications');
         if (enabled && this.auth.isAuthenticated()) {
            this.runtime.viewer();
            this.runtime.config();
            this.runtime.channel();
            untracked(() => {
               const subscription = this.client.events().subscribe(event => {
                  this.bus.intents$.next({
                     action: WIDGET_COMMUNICATION_ACTIONS.event,
                     payload: event
                  });
               });
               const unregister = this.register();
               onCleanup(() => {
                  subscription.unsubscribe();
                  for (const remove of unregister) remove();
               });
            });
         }
      });
   }
   private register(): (() => void)[] {
      const actions = WIDGET_COMMUNICATION_ACTIONS;
      return [
         this.bus.register({
            action: actions.notifications,
            handle: (payload, context) => {
               assertCommunicationActionSource(
                  actions.notifications,
                  context.sourceServiceId
               );
               return firstValueFrom(
                  this.client.notifications(this.after(payload))
               );
            }
         }),
         this.bus.register({
            action: actions.read,
            handle: (payload, context) => {
               assertCommunicationActionSource(
                  actions.read,
                  context.sourceServiceId
               );
               return firstValueFrom(
                  this.client.read(this.string(payload, 'id'))
               );
            }
         }),
         this.bus.register({
            action: actions.messages,
            handle: (payload, context) => {
               assertCommunicationActionSource(
                  actions.messages,
                  context.sourceServiceId
               );
               return firstValueFrom(
                  this.client.messages(
                     this.string(payload, 'conversationId'),
                     this.after(payload)
                  )
               );
            }
         }),
         this.bus.register({
            action: actions.send,
            handle: (payload, context) => {
               assertCommunicationActionSource(
                  actions.send,
                  context.sourceServiceId
               );
               return firstValueFrom(
                  this.client.send(this.string(payload, 'conversationId'), {
                     text: this.string(payload, 'text'),
                     idempotencyKey: this.string(payload, 'idempotencyKey')
                  })
               );
            }
         })
      ];
   }
   private string(payload: unknown, key: string): string {
      const value =
         typeof payload === 'object' && payload !== null
            ? (payload as Record<string, unknown>)[key]
            : undefined;
      if (typeof value !== 'string')
         throw new Error('invalid_communication_intent');
      return value;
   }
   private after(payload: unknown): number {
      const value =
         typeof payload === 'object' && payload !== null
            ? (payload as Record<string, unknown>)['after']
            : undefined;
      if (value === undefined) return 0;
      if (
         typeof value !== 'number' ||
         !Number.isSafeInteger(value) ||
         value < 0
      )
         throw new Error('invalid_event_cursor');
      return value;
   }
}
