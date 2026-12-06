import type { WidgetThemeMode } from './theme.types';

/**
 * Runtime context injected into every widget by the host application.
 * Widgets read this object to adapt their behaviour without importing
 * any internal runtime package directly.
 */
export interface WidgetContext {
   /** Active locale code, e.g. "fa", "en" */
   locale: string;

   /** Text direction derived from the locale */
   dir: 'rtl' | 'ltr';

   /** Identifies which portal the shell is currently serving */
   portalName: string;

   /**
    * Delivery channel the shell is running under.
    * Common values: "web", "mobile", "kiosk"
    */
   channel: string;

   theme?: WidgetThemeContext;

   /**
    * The signed-in viewer's Metapod widget permissions, `resource -> scopes`
    * (e.g. `{ "metabank-widget-loan": ["VIEW"] }`); empty when signed out.
    * Use it for access levels inside the widget. The host and backend still
    * enforce access, so it never grants anything by itself.
    */
   permissions?: Readonly<Record<string, readonly string[]>>;

   /** Arbitrary key-value metadata the host wants to forward to all widgets */
   extra?: Record<string, unknown>;
}

export interface WidgetThemeContext {
   /** The portal palette (brand colours) configured in MetaBase. */
   name: string;
   tokens: Record<string, string>;
   /** The user's light/dark preference; `system` follows the device. */
   mode: WidgetThemeMode;
   /** Light or dark as currently painted. */
   resolvedMode: 'light' | 'dark';
}

/**
 * Per-widget configuration object passed by the portal runtime.
 * The shape is specific to each widget; the runtime treats it as opaque.
 */
export type WidgetConfig = Record<string, unknown>;
