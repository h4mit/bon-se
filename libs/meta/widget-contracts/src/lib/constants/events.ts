// ---------------------------------------------------------------------------
// Intents — messages that widgets send outward to the portal shell
// ---------------------------------------------------------------------------

/**
 * Intents the portal host handles itself. Widgets send them with
 * `widgetHost.execute({ action })`.
 */
export const WIDGET_HOST_INTENTS = {
   /**
    * The widget changed the signed-in session, e.g. signed in or completed
    * KYC. The host reloads the profile and, when the viewer changed, the
    * menus, services and page widgets for it.
    */
   sessionChanged: 'portal.session-changed',
   /**
    * Sets the badge of a page action-bar shortcut configured in Control with
    * the same key, e.g. `{ key: 'notifications.unread', value: 3 }`. A count
    * shows a number (0 hides it); `true`/`false` shows or hides a dot. Keys
    * use lowercase letters, digits, `.`, `_` and `-` (max 64).
    */
   actionBarBadge: 'portal.action-bar.badge'
} as const;
