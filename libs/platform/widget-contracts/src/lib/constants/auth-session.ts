import type { WidgetAuthSessionAction } from '../types/auth-session.types';

export const WIDGET_AUTH_SESSION_ACTIONS = {
   current: 'portal.auth.session.current.v1',
   rotate: 'portal.auth.session.rotate.v1',
   signOut: 'portal.auth.session.sign-out.v1'
} as const;

export function isWidgetAuthSessionAction(
   action: string
): action is WidgetAuthSessionAction {
   return Object.values(WIDGET_AUTH_SESSION_ACTIONS).some(
      value => value === action
   );
}
