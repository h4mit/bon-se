import { apiErrorCode } from '@bon3/control-client';

export function pageCatalogActionErrorKey(error: unknown): string {
   const code = apiErrorCode(error);
   if (code === 'page_changed') return 'control.pages.error.changed';
   if (code === 'page_used_in_service_menu') {
      return 'control.pages.error.used_in_service_menu';
   }
   if (code === 'page_used_in_action_bar') {
      return 'control.pages.error.used_in_action_bar';
   }
   if (
      code === 'resource_deletion_in_progress' ||
      code === 'resource_deletion_changed'
   ) {
      return 'error.http.409';
   }
   return 'error.unexpected';
}
