import { apiErrorCode } from '@metabase-workspace/control/client';

const WIDGET_DELETE_ERROR_KEYS: Record<string, string> = {
   widget_used_for_authentication:
      'control.widgets.error.used_for_authentication',
   widget_used_in_pages: 'control.widgets.error.used_in_pages',
   widget_used_in_service_menu: 'control.widgets.error.used_in_service_menu',
   widget_used_in_services: 'control.widgets.error.used_in_services',
   resource_deletion_in_progress: 'error.http.409',
   resource_deletion_changed: 'error.http.409',
   widget_deletion_in_progress: 'error.http.409'
};

export function widgetDeleteErrorKey(error: unknown): string {
   const code = apiErrorCode(error);
   return (
      (code ? WIDGET_DELETE_ERROR_KEYS[code] : undefined) ?? 'error.unexpected'
   );
}
