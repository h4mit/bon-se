import type { WIDGET_AUTH_SESSION_ACTIONS } from '../constants/auth-session';

export type WidgetAuthSessionAction =
   (typeof WIDGET_AUTH_SESSION_ACTIONS)[keyof typeof WIDGET_AUTH_SESSION_ACTIONS];

export interface WidgetAuthSessionResponse {
   /** A display reference for the verified session in this tab. */
   token: string | null;
}
