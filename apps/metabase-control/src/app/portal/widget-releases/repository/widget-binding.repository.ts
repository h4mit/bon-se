import type { WidgetBinding } from '../types/widget-binding.repository.types';
import type { WidgetBindingEntity } from '../../schema/index';

/** Backend service a widget may call inside a portal. */
export abstract class WidgetBindingRepository {
   /** Creates or replaces the binding of `widgetId` in `portalName`. */
   abstract upsert(binding: WidgetBinding): Promise<void>;

   abstract listByPortal(portalName: string): Promise<WidgetBindingEntity[]>;

   abstract deleteByWidgetId(widgetId: string): Promise<void>;
}
