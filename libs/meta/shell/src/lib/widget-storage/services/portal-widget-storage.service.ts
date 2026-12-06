import { computed, inject, Injectable } from '@angular/core';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import {
   canUseWidgetStorage,
   WIDGET_STORAGE_ACTIONS,
   WIDGET_STORAGE_MAX_VALUE_BYTES,
   widgetStorageManagedKeys,
   type WidgetStorageAction,
   type WidgetStorageKey,
   type WidgetStorageMutationResponse,
   type WidgetStorageValueResponse
} from '@metabase-workspace/meta/widget-contracts';
import { PortalAuthService } from '../../portal-auth/services/portal-auth.service';
import { PortalWidgetStorageNativeAdapter } from './portal-widget-storage-native.adapter';

export class PortalWidgetStorageError extends Error {
   constructor(readonly code: string) {
      super(code);
   }
}

@Injectable({ providedIn: 'root' })
export class PortalWidgetStorageService {
   private readonly native = inject(PortalWidgetStorageNativeAdapter);
   private readonly auth = inject(PortalAuthService);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly sessionScope = computed(() => {
      const phone = this.auth.profile()?.phone.trim();
      return phone ? `${this.runtime.config().tenantId}:${phone}` : null;
   });

   async get(
      sourceServiceId: string,
      key: string
   ): Promise<WidgetStorageValueResponse> {
      this.assertAccess(sourceServiceId, WIDGET_STORAGE_ACTIONS.get, key);
      const result = await this.runNative(adapter =>
         adapter.get(this.requireScope(), key)
      );
      if (result.value !== null && typeof result.value !== 'string') {
         throw new PortalWidgetStorageError('widget_storage_invalid_response');
      }
      return result;
   }

   async set(
      sourceServiceId: string,
      key: string,
      value: string
   ): Promise<WidgetStorageMutationResponse> {
      this.assertAccess(sourceServiceId, WIDGET_STORAGE_ACTIONS.set, key);
      if (
         new TextEncoder().encode(value).byteLength >
         WIDGET_STORAGE_MAX_VALUE_BYTES
      ) {
         throw new PortalWidgetStorageError('widget_storage_value_too_large');
      }
      return this.requireSuccess(
         await this.runNative(adapter =>
            adapter.set(this.requireScope(), key, value)
         )
      );
   }

   async remove(
      sourceServiceId: string,
      key: string
   ): Promise<WidgetStorageMutationResponse> {
      this.assertAccess(sourceServiceId, WIDGET_STORAGE_ACTIONS.remove, key);
      return this.requireSuccess(
         await this.runNative(adapter =>
            adapter.remove(this.requireScope(), key)
         )
      );
   }

   async clear(
      sourceServiceId: string
   ): Promise<WidgetStorageMutationResponse> {
      const keys = widgetStorageManagedKeys(sourceServiceId);
      if (keys.length === 0) {
         throw new PortalWidgetStorageError('widget_storage_source_forbidden');
      }
      const scope = this.requireScope();
      await Promise.all(
         keys.map(key =>
            this.runNative(adapter => adapter.remove(scope, key)).then(result =>
               this.requireSuccess(result)
            )
         )
      );
      return { success: true };
   }

   private assertAccess(
      sourceServiceId: string,
      action: WidgetStorageAction,
      key: string
   ): asserts key is WidgetStorageKey {
      if (!canUseWidgetStorage(sourceServiceId, action, key)) {
         throw new PortalWidgetStorageError('widget_storage_source_forbidden');
      }
   }

   private requireScope(): string {
      const scope = this.sessionScope();
      if (!scope) {
         throw new PortalWidgetStorageError('widget_storage_session_required');
      }
      return scope;
   }

   private requireSuccess(
      result: WidgetStorageMutationResponse
   ): WidgetStorageMutationResponse {
      if (result.success !== true) {
         throw new PortalWidgetStorageError('widget_storage_invalid_response');
      }
      return result;
   }

   private async runNative<TResult>(
      operation: (adapter: PortalWidgetStorageNativeAdapter) => Promise<TResult>
   ): Promise<TResult> {
      if (!this.native.isAvailable()) {
         throw new PortalWidgetStorageError('widget_storage_host_unavailable');
      }
      try {
         return await operation(this.native);
      } catch (error) {
         if (error instanceof PortalWidgetStorageError) throw error;
         throw new PortalWidgetStorageError('widget_storage_failed');
      }
   }
}
