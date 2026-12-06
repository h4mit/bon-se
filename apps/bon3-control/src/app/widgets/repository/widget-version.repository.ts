import type { WidgetVersionEntity } from '../schema/index';

/** Version pinned for each widget by an administrator. */
export abstract class WidgetVersionRepository {
   abstract set(widgetId: string, version: string): Promise<void>;

   abstract list(): Promise<WidgetVersionEntity[]>;

   abstract delete(widgetId: string, version: string): Promise<void>;
}
