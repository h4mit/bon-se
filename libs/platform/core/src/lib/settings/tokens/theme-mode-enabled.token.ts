import { InjectionToken } from '@angular/core';
/**
 * Light/dark theme mode belongs to the customer portal. Other hosts, such as
 * the control portal, keep painting the light mode whatever the device uses.
 */
export const THEME_MODE_ENABLED = new InjectionToken<boolean>(
   'THEME_MODE_ENABLED',
   { factory: () => false }
);
