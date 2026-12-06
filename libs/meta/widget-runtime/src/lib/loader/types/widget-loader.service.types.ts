import { type WidgetRegistration } from '@metabase-workspace/meta/widget-contracts';

export type WidgetResolution =
   | { success: true; registration: WidgetRegistration }
   | { success: false; error: string };
