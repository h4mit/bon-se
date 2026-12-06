import type { AppSettingsState } from '../types/app-settings.service.types';

/** User preferences never replace configured settings with obsolete or malformed values. */
export function readStoredSettings(value: unknown): Partial<AppSettingsState> {
   const settings: Partial<AppSettingsState> = {};
   if (value && typeof value === 'object' && !Array.isArray(value)) {
      const stored = value as Record<string, unknown>;
      if (typeof stored['theme'] === 'string' && stored['theme'].trim())
         settings.theme = stored['theme'];
      if (
         stored['themeMode'] === 'light' ||
         stored['themeMode'] === 'dark' ||
         stored['themeMode'] === 'system'
      )
         settings.themeMode = stored['themeMode'];
      if (
         stored['currencyBase'] === 'irr' ||
         stored['currencyBase'] === 'toman'
      )
         settings.currencyBase = stored['currencyBase'];
      if (
         stored['fontScale'] === 'sm' ||
         stored['fontScale'] === 'md' ||
         stored['fontScale'] === 'lg'
      )
         settings.fontScale = stored['fontScale'];
      if (
         stored['fontFamily'] === 'yekan-bakh' ||
         stored['fontFamily'] === 'system'
      )
         settings.fontFamily = stored['fontFamily'];
   }
   return settings;
}
