import {
   ACTION_BAR_BADGE_KEY_PATTERN,
   ACTION_BAR_RESPONSE_FIELD_PATTERN,
   ACTION_BAR_SERVICE_PATH_PATTERN
} from '@metabase-workspace/control/validators';
import type { PageActionBarBadge } from '../types/page-layout-builder.types';

/** Same rules as the API, so the editor never saves a badge it rejects. */
export function isActionBarBadgeValid(
   badge: PageActionBarBadge | undefined
): boolean {
   if (!badge) return true;
   return badge.source === 'intent'
      ? ACTION_BAR_BADGE_KEY_PATTERN.test(badge.key)
      : !!badge.serviceKey &&
           ACTION_BAR_SERVICE_PATH_PATTERN.test(badge.path) &&
           ACTION_BAR_RESPONSE_FIELD_PATTERN.test(badge.field);
}
