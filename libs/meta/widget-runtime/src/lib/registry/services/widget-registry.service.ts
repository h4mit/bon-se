import { Injectable } from '@angular/core';
import {
   InstalledWidgetRegistration,
   RemoteWidgetRegistration,
   WidgetRegistration,
   isRemoteWidget
} from '@metabase-workspace/meta/widget-contracts';

/**
 * Central registry that keeps track of all widgets available in the runtime.
 *
 * Consumer apps call `registerInstalled()` or `registerRemote()` during
 * application bootstrap (e.g. inside `app.config.ts`).
 * The widget host component calls `resolve()` to look up a widget by ID.
 */
@Injectable({ providedIn: 'root' })
export class WidgetRegistryService {
   private readonly _registry = new Map<string, WidgetRegistration>();

   // ---------------------------------------------------------------------------
   // Registration API
   // ---------------------------------------------------------------------------

   /**
    * Register a widget that is already compiled into the app bundle.
    * Its custom element must be defined before this call (or defined lazily
    * by importing the widget module).
    */
   registerInstalled(reg: InstalledWidgetRegistration): void {
      this._registry.set(reg.widgetId, reg);
   }

   /**
    * Register a widget whose script will be loaded at runtime from a remote URL.
    * The script must define the custom element and announce itself via
    * `window.MetaBankWidgets`.
    */
   registerRemote(reg: RemoteWidgetRegistration): void {
      this._registry.set(reg.widgetId, {
         ...reg,
         scriptUrl: normalizeWidgetScriptUrl(reg.scriptUrl)
      });
   }

   // ---------------------------------------------------------------------------
   // Resolution API
   // ---------------------------------------------------------------------------

   /** Returns the registration for a widget ID, or `undefined` if unknown. */
   resolve(widgetId: string): WidgetRegistration | undefined {
      return this._registry.get(widgetId);
   }

   /** Returns true when a widget ID is registered (installed or remote). */
   has(widgetId: string): boolean {
      return this._registry.has(widgetId);
   }

   /** Returns true when the registration is a remote widget. */
   isRemote(widgetId: string): boolean {
      const reg = this._registry.get(widgetId);
      return reg !== undefined && isRemoteWidget(reg);
   }

   /** Snapshot of all registrations — useful for diagnostics/tooling. */
   all(): WidgetRegistration[] {
      return Array.from(this._registry.values());
   }
}

/**
 * Keeps BFF-owned widget artifacts on the origin that is currently serving the
 * portal. This also repairs releases persisted before build URLs became
 * origin-relative. External CDN URLs are intentionally left untouched.
 */
export function normalizeWidgetScriptUrl(url: string): string {
   const normalized = url.replace(
      /\/api\/admin\/portal-catalog\/assets\//,
      '/api/assets/'
   );

   try {
      const parsed = new URL(normalized, 'https://metabase.invalid');
      if (parsed.pathname.startsWith('/api/assets/')) {
         return `${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
   } catch {
      return normalized;
   }

   return normalized;
}
