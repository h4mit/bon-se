import { Type } from '@angular/core';

export type LayoutSlotId = string;

export interface LayoutPlugin {
   readonly id: string;
   readonly titleKey: string;
   readonly component: Type<unknown>;
   readonly pageId: string;
   readonly slotId: LayoutSlotId;
}
