import { DestroyRef, inject, Injectable } from '@angular/core';
import {
   IntentBus,
   type ServiceIntentContext
} from '@metabase-workspace/meta/core';
import {
   WIDGET_STORAGE_ACTIONS,
   type WidgetStorageKeyRequest,
   type WidgetStorageSetRequest
} from '@metabase-workspace/meta/widget-contracts';
import {
   PortalWidgetStorageError,
   PortalWidgetStorageService
} from './portal-widget-storage.service';

@Injectable()
export class PortalWidgetStorageIntents {
   private readonly intentBus = inject(IntentBus);
   private readonly storage = inject(PortalWidgetStorageService);
   private readonly destroyRef = inject(DestroyRef);
   private started = false;

   start(): void {
      if (!this.started) {
         this.started = true;
         const unregister = [
            this.intentBus.register({
               action: WIDGET_STORAGE_ACTIONS.get,
               handle: (payload, context) => {
                  const source = this.source(context);
                  const request = this.keyRequest(payload);
                  return this.storage.get(source, request.key);
               }
            }),
            this.intentBus.register({
               action: WIDGET_STORAGE_ACTIONS.set,
               handle: (payload, context) => {
                  const source = this.source(context);
                  const request = this.setRequest(payload);
                  return this.storage.set(source, request.key, request.value);
               }
            }),
            this.intentBus.register({
               action: WIDGET_STORAGE_ACTIONS.remove,
               handle: (payload, context) => {
                  const source = this.source(context);
                  const request = this.keyRequest(payload);
                  return this.storage.remove(source, request.key);
               }
            }),
            this.intentBus.register({
               action: WIDGET_STORAGE_ACTIONS.clear,
               handle: (payload, context) => {
                  this.emptyPayload(payload);
                  return this.storage.clear(this.source(context));
               }
            })
         ];
         this.destroyRef.onDestroy(() => {
            for (const remove of unregister) remove();
         });
      }
   }

   private source(context: ServiceIntentContext): string {
      const source = context.sourceServiceId;
      if (!source) {
         throw new PortalWidgetStorageError('widget_storage_source_forbidden');
      }
      return source;
   }

   private keyRequest(payload: unknown): WidgetStorageKeyRequest {
      if (
         !this.isRecord(payload) ||
         Object.keys(payload).length !== 1 ||
         typeof payload['key'] !== 'string'
      ) {
         throw new PortalWidgetStorageError('widget_storage_invalid_request');
      }
      return { key: payload['key'] };
   }

   private setRequest(payload: unknown): WidgetStorageSetRequest {
      if (
         !this.isRecord(payload) ||
         Object.keys(payload).length !== 2 ||
         typeof payload['key'] !== 'string' ||
         typeof payload['value'] !== 'string'
      ) {
         throw new PortalWidgetStorageError('widget_storage_invalid_request');
      }
      return { key: payload['key'], value: payload['value'] };
   }

   private emptyPayload(payload: unknown): void {
      if (!this.isRecord(payload) || Object.keys(payload).length !== 0) {
         throw new PortalWidgetStorageError('widget_storage_invalid_request');
      }
   }

   private isRecord(value: unknown): value is Record<string, unknown> {
      return (
         typeof value === 'object' && value !== null && !Array.isArray(value)
      );
   }
}
