import type { WidgetResolution } from '../types/widget-loader.service.types';
import { Injectable, inject } from '@angular/core';
import {
   type WidgetRegistration,
   isRemoteWidget
} from '@metabase-workspace/meta/widget-contracts';
import { ScriptLoaderService } from './script-loader.service';
import { WidgetRegistryService } from '../../registry/services/widget-registry.service';
import { WidgetStyleScopeService } from './widget-style-scope.service';

/**
 * Resolves a widget registration and prepares its custom element for mounting.
 * Runtime/script deduplication remains centralized in ScriptLoaderService.
 */
@Injectable({ providedIn: 'root' })
export class WidgetLoaderService {
   private readonly registry = inject(WidgetRegistryService);
   private readonly scripts = inject(ScriptLoaderService);
   private readonly styleScope = inject(WidgetStyleScopeService);

   async resolve(widgetId: string): Promise<WidgetResolution> {
      const registration = this.registry.resolve(widgetId);
      if (!registration) {
         return {
            success: false,
            error: `Widget not registered: "${widgetId}"`
         };
      }

      if (isRemoteWidget(registration)) {
         if (registration.runtime) {
            const runtime = await this.scripts.loadRuntime(
               registration.runtime
            );
            if (!runtime.success) {
               return {
                  success: false,
                  error: runtime.error ?? 'Shared runtime load failed'
               };
            }
         }

         const script = await this.scripts.load(
            registration.scriptUrl,
            registration.integrity
         );
         if (!script.success) {
            return {
               success: false,
               error: script.error ?? 'Unknown script load error'
            };
         }

         const ready = (
            window as Window & {
               MetaBaseWidgets?: { ready?: Record<string, Promise<void>> };
            }
         ).MetaBaseWidgets?.ready?.[widgetId];
         if (ready) {
            const error = await this.waitForBootstrap(ready);
            if (error) {
               this.scripts.forget(registration.scriptUrl);
               return { success: false, error };
            }
         }
      }

      if (!customElements.get(registration.elementTag)) {
         return {
            success: false,
            error: `Custom element <${registration.elementTag}> was not defined after script load`
         };
      }

      return { success: true, registration };
   }

   private async waitForBootstrap(
      ready: Promise<void>
   ): Promise<string | undefined> {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
         await Promise.race([
            ready,
            new Promise<never>((_resolve, reject) => {
               timer = setTimeout(
                  () => reject(new Error('Widget bootstrap timed out')),
                  10_000
               );
            })
         ]);
         return undefined;
      } catch {
         return 'Widget bootstrap failed or timed out while loading its dependencies';
      } finally {
         clearTimeout(timer);
      }
   }

   /**
    * Activates the widget's global styles while an instance is mounted.
    * Call the returned function on unmount so they stop affecting other pages.
    */
   acquireStyles(registration: WidgetRegistration): () => void {
      return isRemoteWidget(registration)
         ? this.styleScope.acquire(
              registration.scriptUrl,
              registration.elementTag
           )
         : () => undefined;
   }
}
