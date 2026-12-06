import type {
   CurrencyBase,
   FontFamily,
   FontScale,
   ThemeMode,
   ThemeName
} from './settings.types';
import type { SupportedLocale } from '../../i18n/types/i18n-hub.types';

export interface AppSettingsState {
   /** The portal palette (brand colours) configured in MetaBase. */
   theme: ThemeName;
   /** Light, dark or the device setting; independent of the palette. */
   themeMode: ThemeMode;
   locale: SupportedLocale;
   currencyBase: CurrencyBase;
   fontScale: FontScale;
   fontFamily: FontFamily;
}

export interface SettingsChangedPayload {
   changedKeys: (keyof AppSettingsState)[];
   previous: AppSettingsState;
   current: AppSettingsState;
}
