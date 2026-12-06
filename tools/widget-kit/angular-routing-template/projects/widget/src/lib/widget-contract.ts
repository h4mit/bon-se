export interface WidgetContext {
   locale?: string;
   dir?: 'rtl' | 'ltr';
   portalName?: string;
   channel?: string;
   theme?: WidgetThemeContext;
   host?: {
      name?: string;
      version?: string;
   };
}

/** Light/dark preference; `system` follows the device. */
export type WidgetThemeMode = 'light' | 'dark' | 'system';

export interface WidgetThemeContext {
   /** The portal palette (brand colours) configured in Bon3. */
   name: string;
   tokens: Record<string, string>;
   /** The user's light/dark preference; missing on older hosts. */
   mode?: WidgetThemeMode;
   /** Light or dark as currently painted; missing on older hosts. */
   resolvedMode?: 'light' | 'dark';
}

export const WIDGET_THEME_ACTIONS = {
   set: 'portal.theme.set',
   setMode: 'portal.theme-mode.set'
} as const;

export const WIDGET_AUTH_SESSION_ACTIONS = {
   current: 'portal.auth.session.current.v1',
   rotate: 'portal.auth.session.rotate.v1',
   signOut: 'portal.auth.session.sign-out.v1'
} as const;

export interface WidgetAuthSessionResponse {
   /** Display reference for this tab. Only the BFF authenticates requests. */
   token: string | null;
}

export const WIDGET_BIOMETRIC_ACTIONS = {
   status: 'portal.auth.biometric.status.v1',
   enable: 'portal.auth.biometric.enable.v1',
   login: 'portal.auth.biometric.login.v1',
   forget: 'portal.auth.biometric.forget.v1'
} as const;

export const WIDGET_BIOMETRIC_SETTINGS_ACTIONS = {
   status: 'portal.content.biometric.status.v1',
   enable: 'portal.content.biometric.enable.v1',
   forget: 'portal.content.biometric.forget.v1'
} as const;

export interface WidgetBiometricStatus {
   available: boolean;
   enrolled: boolean;
   credentialSaved: boolean;
   method: 'face' | 'fingerprint' | 'iris' | 'multiple' | 'unknown';
}

export interface WidgetBiometricEnableRequest {
   username: string;
   password: string;
}

export interface WidgetBiometricEnableResponse {
   enabled: true;
}

export interface WidgetBiometricLoginResponse {
   status: 'otp_required';
   expiresIn: number;
   otpLength: number;
}

export interface WidgetBiometricForgetResponse {
   forgotten: true;
}

export interface WidgetThemeSetResponse {
   name: string;
}

export interface WidgetThemeModeSetResponse {
   mode: WidgetThemeMode;
}

/**
 * Detail of the `widget-event` a widget dispatches on its element (bubbling,
 * composed). It mirrors the portal's `WidgetHostEvent`.
 */
interface WidgetEventBase {
   /** Optional: the host already knows which slot the event came from. */
   widgetId?: string;
}

/** Leave the widget for a portal route, e.g. "services/mobile-topup". */
export interface WidgetNavigateEvent extends WidgetEventBase {
   type: 'navigate';
   route: string;
}

/** Fatal load, mount or runtime failure only; handled errors stay in the widget UI. */
export interface WidgetErrorEvent extends WidgetEventBase {
   type: 'error';
   message: string;
   cause?: unknown;
}

/** Sent by the host when the widget element is in the page. */
export interface WidgetReadyEvent extends WidgetEventBase {
   type: 'ready';
}

export type WidgetHostEvent =
   WidgetReadyEvent | WidgetErrorEvent | WidgetNavigateEvent;

export interface WidgetIntent {
   action: string;
   payload?: Record<string, unknown>;
}

export interface WidgetServiceRequest {
   serviceKey: string;
   version: string;
   path?: string;
   method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
   query?: Record<string, string | number | boolean | readonly string[]>;
   body?: unknown;
   idempotencyKey?: string;
}

export interface WidgetHostApi {
   readonly version: '1';
   execute<TResult = unknown>(intent: WidgetIntent): Promise<TResult[]>;
   request<TResult = unknown>(request: WidgetServiceRequest): Promise<TResult>;
   subscribe(action: string, callback: (payload: unknown) => void): () => void;
}

export interface Bon3WidgetsGlobal {
   widgets?: Record<string, string>;
   /** Bootstrap completion for the registered widget element. */
   ready?: Record<string, Promise<void>>;
   locale?: string;
   i18n?: Record<string, string>;
}

declare global {
   interface Window {
      Bon3Widgets?: Bon3WidgetsGlobal;
   }
}
