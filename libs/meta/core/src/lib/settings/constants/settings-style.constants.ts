import type { SupportedLocale } from '../../i18n/types/i18n-hub.types';
import type { FontFamily, FontScale } from '../types/settings.types';
import { METABANK_BRAND_TOKENS } from '../../theme/constants/metabank-brand-tokens';
export const STORAGE_KEY = 'neobank.app-settings';
export const DIR_BY_LOCALE: Record<SupportedLocale, 'rtl' | 'ltr'> = {
   fa: 'rtl',
   en: 'ltr'
};
export const FONT_FAMILY_TOKENS: Record<FontFamily, string> = {
   'yekan-bakh':
      '"Yekan Bakh FaNum", Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
   system: 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif'
};
export const FONT_SCALE_TOKENS: Record<FontScale, string> = {
   sm: '0.925',
   md: '1',
   lg: '1.08'
};
export const SETTINGS_OWNED_STYLE_TOKENS = new Set([
   '--app-font-family',
   '--app-font-scale'
]);
export const THEME_TOKENS: Record<string, Record<string, string>> = {
   default: METABANK_BRAND_TOKENS,
   light: METABANK_BRAND_TOKENS,
   dark: {
      '--color-bg': '#101418',
      '--color-surface': '#1f2933',
      '--color-text': '#f8fafc',
      '--color-muted': '#cbd5e1',
      '--color-border': '#475467',
      '--color-primary': '#2dd4bf',
      '--color-accent': '#f97066'
   },
   private: METABANK_BRAND_TOKENS
};
export const DEFAULT_THEME_MODE = 'system' as const;
/**
 * Page colours of the dark theme mode. They replace only the background,
 * surface, text and border tokens; the palette keeps its brand colours.
 */
export const DARK_MODE_TOKENS: Record<string, string> = {
   '--color-bg': '#0b1117',
   '--color-surface': '#151d26',
   '--color-text': '#f1f5f9',
   '--color-muted': '#94a3b8',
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
