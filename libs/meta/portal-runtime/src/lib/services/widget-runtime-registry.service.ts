import type { RuntimeMap } from '../types/widget-runtime-registry.service.types';

import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class WidgetRuntimeRegistryService {
   resolve(widgetId: string): string | null {
      if (!widgetId) return null;
      const map =
         (window as unknown as { MetaBaseWidgets?: RuntimeMap }).MetaBaseWidgets
            ?.widgets ?? {};
      return map[widgetId] ?? map[this.norm(widgetId)] ?? null;
   }

   private norm(value: string): string {
      return value
         .trim()
         .toLowerCase()
         .replace(/[._\s]+/g, '-');
   }
}
