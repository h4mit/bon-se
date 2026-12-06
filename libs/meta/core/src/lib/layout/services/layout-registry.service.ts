import { inject, Injectable } from '@angular/core';
import { LAYOUT_PLUGINS } from '../tokens/layout.tokens';
import { LayoutPlugin, LayoutSlotId } from '../types/layout.types';

@Injectable({ providedIn: 'root' })
export class LayoutRegistryService {
   private readonly plugins = inject(LAYOUT_PLUGINS, { optional: true }) ?? [];

   pluginForSlot(pageId: string, slotId: LayoutSlotId): LayoutPlugin | null {
      return (
         this.plugins.find(p => p.pageId === pageId && p.slotId === slotId) ??
         null
      );
   }

   pluginsForPage(pageId: string): LayoutPlugin[] {
      return this.plugins.filter(p => p.pageId === pageId);
   }
}
