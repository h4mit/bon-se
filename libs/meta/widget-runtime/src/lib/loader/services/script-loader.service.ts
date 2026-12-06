import type { ScriptLoadResult } from '../types/script-loader.service.types';
import { inject, Injectable } from '@angular/core';
import type { WidgetRuntimeRequirement } from '@metabase-workspace/meta/widget-contracts';
import { WidgetStyleScopeService } from './widget-style-scope.service';
import {
   isAndroidEmulatorHost,
   nativeDevServerUrl
} from './native-dev-server-url';

/**
 * Manages dynamic `<script>` injection for remote widgets.
 *
 * Key responsibilities:
 *  - Prevents loading the same URL twice (deduplication via a pending-promise cache)
 *  - Supports an optional load timeout
 *  - Optionally validates the Subresource Integrity (SRI) `integrity` attribute
 */
@Injectable({ providedIn: 'root' })
export class ScriptLoaderService {
   /** Cache of in-flight or completed load promises keyed by script URL. */
   private readonly _loaded = new Map<string, Promise<ScriptLoadResult>>();
   private readonly requests = new Map<
      string,
      { integrity?: string; scriptType: 'classic' | 'module' }
   >();
   private readonly runtimeVersions = new Map<string, string>();
   private readonly styleScope = inject(WidgetStyleScopeService);

   async loadRuntime(
      runtime: WidgetRuntimeRequirement,
      timeoutMs = 15_000
   ): Promise<ScriptLoadResult> {
      const descriptor = (
         window as Window & {
            MetaBaseWidgetRuntime?: { id?: string; version?: string };
         }
      ).MetaBaseWidgetRuntime;
      if (
         descriptor?.id === runtime.id &&
         descriptor.version === runtime.version
      ) {
         this.runtimeVersions.set(runtime.id, runtime.version);
         return { url: runtime.scriptUrl ?? 'host', success: true };
      }
      if (descriptor) {
         return {
            url: runtime.scriptUrl ?? 'host',
            success: false,
            error: `Runtime conflict: host exposes "${descriptor.id ?? 'unknown'}@${descriptor.version ?? 'unknown'}", requested "${runtime.id}@${runtime.version}"`
         };
      }

      const loadedVersion = this.runtimeVersions.get(runtime.id);
      if (loadedVersion && loadedVersion !== runtime.version) {
         return {
            url: runtime.scriptUrl ?? 'host',
            success: false,
            error: `Runtime conflict for "${runtime.id}": loaded ${loadedVersion}, requested ${runtime.version}`
         };
      }
      if (loadedVersion === runtime.version) {
         return { url: runtime.scriptUrl ?? 'host', success: true };
      }
      if (!runtime.scriptUrl) {
         return {
            url: 'host',
            success: false,
            error: `Required runtime "${runtime.id}@${runtime.version}" is not installed by the host`
         };
      }

      const result = await this.load(
         runtime.scriptUrl,
         runtime.integrity,
         timeoutMs,
         runtime.scriptType
      );
      if (!result.success) return result;

      const loadedDescriptor = (
         window as Window & {
            MetaBaseWidgetRuntime?: { id?: string; version?: string };
         }
      ).MetaBaseWidgetRuntime;
      if (
         loadedDescriptor?.id !== runtime.id ||
         loadedDescriptor.version !== runtime.version
      ) {
         this.forget(runtime.scriptUrl);
         return {
            url: runtime.scriptUrl,
            success: false,
            error: `Runtime "${runtime.id}@${runtime.version}" did not expose the expected contract`
         };
      }

      this.runtimeVersions.set(runtime.id, runtime.version);
      return result;
   }

   /**
    * Injects a `<script>` tag for `url` and returns a promise that resolves
    * when the script has loaded or rejects on error / timeout.
    *
    * Calling this method multiple times with the same URL is safe — the
    * existing promise is returned immediately without injecting a duplicate tag.
    *
    * @param url       Absolute URL to the widget entry script
    * @param integrity Optional SRI hash, e.g. "sha256-abc123=="
    * @param timeoutMs Maximum milliseconds to wait before rejecting (default 10 s)
    * @param scriptType `module` for ES module scripts (the shared runtime)
    */
   load(
      url: string,
      integrity?: string,
      timeoutMs = 10_000,
      scriptType: 'classic' | 'module' = 'classic'
   ): Promise<ScriptLoadResult> {
      // Return cached promise if the script is already loading or loaded
      const cached = this._loaded.get(url);
      if (cached) {
         const request = this.requests.get(url);
         if (
            !request ||
            request.integrity !== integrity ||
            request.scriptType !== scriptType
         ) {
            return Promise.resolve({
               url,
               success: false,
               error: 'Script URL was already requested with different integrity or script type'
            });
         }
         return cached;
      }

      const stylesBefore = this.styleScope.snapshot();
      const promise = new Promise<ScriptLoadResult>(resolve => {
         const script = document.createElement('script');
         script.src = this.runtimeUrl(url);
         script.type = scriptType === 'module' ? 'module' : 'text/javascript';
         script.async = true;

         // Apply SRI integrity check when provided
         if (integrity) {
            script.integrity = integrity;
            script.crossOrigin = 'anonymous';
         }

         // Timeout guard
         const timer = setTimeout(() => {
            script.remove();
            this.forget(url);
            resolve({
               url,
               success: false,
               error: `Script load timed out after ${timeoutMs}ms: ${url}`
            });
         }, timeoutMs);

         script.onload = () => {
            clearTimeout(timer);
            this.styleScope.claim(url, stylesBefore);
            resolve({ url, success: true });
         };

         script.onerror = () => {
            clearTimeout(timer);
            this.forget(url); // Allow retry on explicit error
            resolve({
               url,
               success: false,
               error: `Failed to load script: ${url}`
            });
         };

         document.head.appendChild(script);
      });

      this._loaded.set(url, promise);
      this.requests.set(url, { integrity, scriptType });
      return promise;
   }

   private runtimeUrl(path: string): string {
      const devMode = typeof ngDevMode === 'undefined' || !!ngDevMode;
      const url = devMode
         ? nativeDevServerUrl(path)
         : new URL(path, document.baseURI);
      const localHosts = new Set(['127.0.0.1', 'localhost']);
      if (
         localHosts.has(location.hostname) &&
         (localHosts.has(url.hostname) ||
            (devMode && isAndroidEmulatorHost(url.hostname)))
      ) {
         url.searchParams.set('metabase-runtime', '2');
      }
      return url.toString();
   }

   /** Returns true when a script URL has already been injected (or is in flight). */
   isLoaded(url: string): boolean {
      return this._loaded.has(url);
   }

   /** Clears a cached entry so the script can be retried. */
   forget(url: string): void {
      this._loaded.delete(url);
      this.requests.delete(url);
   }
}
