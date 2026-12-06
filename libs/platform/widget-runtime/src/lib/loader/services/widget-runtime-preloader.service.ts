import { Injectable, inject } from '@angular/core';
import { BON3_WIDGET_RUNTIME } from '@bon3/widget-contracts';
import { ScriptLoaderService } from './script-loader.service';

/**
 * Loads the shared widget runtime (Angular and RxJS for remote widgets, about
 * 200 KB gzip) once the shell is idle instead of blocking bootstrap with a
 * `<script defer>` in index.html.
 *
 * index.html only preloads the file with low priority; this service executes
 * it from the cache when the mounted portal shell has rendered and the main thread is free. A widget that mounts
 * earlier calls `ScriptLoaderService.loadRuntime` itself and shares the same
 * in-flight load, so nothing depends on the order.
 */
@Injectable({ providedIn: 'root' })
export class WidgetRuntimePreloader {
   private readonly scripts = inject(ScriptLoaderService);
   private started = false;

   start(): void {
      if (!this.started) {
         this.started = true;

         const load = () => {
            void this.scripts.loadRuntime(BON3_WIDGET_RUNTIME);
         };
         const idle = (
            globalThis as {
               requestIdleCallback?: (
                  callback: () => void,
                  options?: { timeout: number }
               ) => number;
            }
         ).requestIdleCallback;
         if (idle) idle.call(globalThis, load, { timeout: 3000 });
         else setTimeout(load, 1);
      }
   }
}
