import type { WidgetBindingEntity } from '../../schema/index';

export type WidgetBinding = Pick<
   WidgetBindingEntity,
   | 'portalName'
   | 'widgetId'
   | 'serviceId'
   | 'methods'
   | 'queryParams'
   | 'intentActions'
>;
