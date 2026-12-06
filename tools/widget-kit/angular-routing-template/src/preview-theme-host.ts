import {
   WIDGET_THEME_ACTIONS,
   type WidgetContext,
   type WidgetHostApi,
   type WidgetThemeMode
} from '@widget-template/library';
import type { PreviewAuthSession } from './preview-auth-session';

export const PREVIEW_THEMES = {
   default: {} as Record<string, string>,
   sport: {
      '--color-primary': '#2563eb',
      '--color-surface': '#ffffff',
      '--color-text': '#172554'
   } as Record<string, string>
};

type PreviewThemeName = keyof typeof PREVIEW_THEMES;

function isPreviewTheme(name: unknown): name is PreviewThemeName {
   return typeof name === 'string' && Object.hasOwn(PREVIEW_THEMES, name);
}

/** Bon3 page colours for previewing widgets in dark mode. */
export const PREVIEW_DARK_TOKENS: Record<string, string> = {
   '--color-bg': '#0b1117',
   '--color-surface': '#151d26',
   '--color-text': '#f1f5f9',
   '--color-border': '#334155',
   '--color-neutral-50': '#0f172a',
   '--color-neutral-100': '#1e293b',
   '--color-neutral-200': '#273449',
   '--color-neutral-300': '#334155',
   '--color-neutral-400': '#64748b',
   '--color-neutral-500': '#94a3b8',
   '--color-neutral-600': '#cbd5e1',
   '--color-neutral-700': '#e2e8f0',
   '--color-neutral-800': '#f1f5f9',
   '--color-neutral-900': '#f8fafc',
   '--surface-secondary': '#1e293b',
   '--text-primary': '#f1f5f9',
   '--text-secondary': '#cbd5e1',
   '--text-muted': '#94a3b8',
   '--border': '#334155',
   '--border-light': '#273449'
};

const THEME_MODES: readonly WidgetThemeMode[] = ['light', 'dark', 'system'];

function isThemeMode(mode: unknown): mode is WidgetThemeMode {
   return THEME_MODES.some(item => item === mode);
}

export const PREVIEW_WIDGET_CONTEXT: WidgetContext & { portalName: string } = {
   locale: 'fa',
   dir: 'rtl',
   portalName: 'widget-preview',
   channel: 'web',
   theme: {
      name: 'default',
      tokens: PREVIEW_THEMES.default,
      mode: 'system',
      resolvedMode: 'light'
   }
};

export function createPreviewThemeHost(
   element: HTMLElement,
   authSession?: PreviewAuthSession
): WidgetHostApi {
   return {
      version: '1',
      execute: async <TResult>(intent: {
         action: string;
         payload?: Record<string, unknown>;
      }) => {
         const result =
            authSession?.(intent.action, intent.payload) ??
            runPreviewIntent(element, intent);
         return [(await result) as TResult];
      },
      request: () =>
         Promise.reject(new Error('preview_service_request_not_configured')),
      subscribe: () => () => undefined
   };
}

function runPreviewIntent(
   element: HTMLElement,
   intent: { action: string; payload?: Record<string, unknown> }
): unknown {
   if (intent.action === WIDGET_THEME_ACTIONS.setMode) {
      const mode = intent.payload?.mode;
      if (!isThemeMode(mode)) throw new Error('invalid_portal_theme_mode');
      applyThemeMode(element, mode);
      return { mode };
   }
   if (intent.action !== WIDGET_THEME_ACTIONS.set) {
      throw new Error(`unsupported_intent_action: ${intent.action}`);
   }
   const name = intent.payload?.name;
   if (!isPreviewTheme(name)) {
      throw new Error('unsupported_portal_theme');
   }
   applyTheme(element, name);
   return { name };
}

function applyTheme(element: HTMLElement, name: PreviewThemeName): void {
   const tokens = PREVIEW_THEMES[name];
   const tokenNames = new Set(
      Object.values(PREVIEW_THEMES).flatMap(theme => Object.keys(theme))
   );
   for (const token of tokenNames)
      document.documentElement.style.removeProperty(token);
   for (const [token, value] of Object.entries(tokens)) {
      document.documentElement.style.setProperty(token, value);
   }
   const target = element as unknown as { widgetContext: WidgetContext };
   target.widgetContext = {
      ...target.widgetContext,
      theme: { ...target.widgetContext.theme, name, tokens }
   };
}

function applyThemeMode(element: HTMLElement, mode: WidgetThemeMode): void {
   const prefersDark =
      typeof matchMedia === 'function' &&
      matchMedia('(prefers-color-scheme: dark)').matches;
   const resolvedMode =
      mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
   const root = document.documentElement;
   root.dataset.theme = resolvedMode;
   root.style.colorScheme = resolvedMode;
   for (const [token, value] of Object.entries(PREVIEW_DARK_TOKENS)) {
      if (resolvedMode === 'dark') root.style.setProperty(token, value);
      else root.style.removeProperty(token);
   }
   const target = element as unknown as { widgetContext: WidgetContext };
   const theme = target.widgetContext.theme ?? {
      name: 'default',
      tokens: PREVIEW_THEMES.default
   };
   target.widgetContext = {
      ...target.widgetContext,
      theme: { ...theme, mode, resolvedMode }
   };
}
