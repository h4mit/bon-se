import { type WidgetRegistration } from '@bon3/widget-contracts';

export type WidgetResolution =
   | { success: true; registration: WidgetRegistration }
   | { success: false; error: string };
