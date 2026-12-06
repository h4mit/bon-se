import type { SupportedLocale } from '../types/i18n-hub.types';
export const SUPPORTED_LOCALES = ['fa', 'en'] as const;

export function isSupportedLocale(locale: string): locale is SupportedLocale {
   return SUPPORTED_LOCALES.includes(locale as SupportedLocale);
}
