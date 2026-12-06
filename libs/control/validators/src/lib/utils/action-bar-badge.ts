/** A badge key a widget publishes, e.g. `notifications.unread`. */
export const ACTION_BAR_BADGE_KEY_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;

/** A proxy path below the service key, e.g. `v1/notifications/unread-count`. */
export const ACTION_BAR_SERVICE_PATH_PATTERN =
   /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}(?:\/[A-Za-z0-9][A-Za-z0-9._-]{0,127}){0,31}$/;

/** A dot path into the service response, e.g. `data.unreadCount`. */
export const ACTION_BAR_RESPONSE_FIELD_PATTERN =
   /^[A-Za-z_][A-Za-z0-9_]{0,63}(?:\.[A-Za-z_][A-Za-z0-9_]{0,63}){0,7}$/;

/** Service badges refresh at most this often, so a header never floods a service. */
export const ACTION_BAR_BADGE_MIN_REFRESH_SECONDS = 30;
export const ACTION_BAR_BADGE_MAX_REFRESH_SECONDS = 3600;

/**
 * A badge value from an intent or a service field: a count of zero or more,
 * or a flag. Anything else is ignored so a bad payload never shows a badge.
 */
export function actionBarBadgeValue(value: unknown): number | boolean | null {
   if (typeof value === 'boolean') return value;
   if (typeof value === 'number' && Number.isInteger(value) && value >= 0) {
      return value;
   }
   return null;
}
