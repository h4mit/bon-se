export type ThemeName = string;

export type CurrencyBase = 'irr' | 'toman';

export type FontScale = 'sm' | 'md' | 'lg';

export type FontFamily = 'yekan-bakh' | 'system';

/** The light/dark preference; `system` follows the device. */
export type ThemeMode = 'light' | 'dark' | 'system';

/** The light/dark appearance actually painted on the page. */
export type ResolvedThemeMode = 'light' | 'dark';
