/** Versioned biometric login intents handled by the native portal host. */
export const WIDGET_BIOMETRIC_ACTIONS = {
   status: 'portal.auth.biometric.status.v1',
   enable: 'portal.auth.biometric.enable.v1',
   login: 'portal.auth.biometric.login.v1',
   forget: 'portal.auth.biometric.forget.v1'
} as const;

/**
 * Versioned biometric settings intents available only to the approved profile
 * content widget. Login stays on the authentication-widget contract above.
 */
export const WIDGET_BIOMETRIC_SETTINGS_ACTIONS = {
   status: 'portal.content.biometric.status.v1',
   enable: 'portal.content.biometric.enable.v1',
   forget: 'portal.content.biometric.forget.v1'
} as const;
