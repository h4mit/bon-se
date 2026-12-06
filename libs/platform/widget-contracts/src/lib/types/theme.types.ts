export interface WidgetThemeSetRequest {
   name: string;
}

export interface WidgetThemeSetResponse {
   name: string;
}

/** Light/dark preference; `system` follows the device. */
export type WidgetThemeMode = 'light' | 'dark' | 'system';

export interface WidgetThemeModeSetRequest {
   mode: WidgetThemeMode;
}

export interface WidgetThemeModeSetResponse {
   mode: WidgetThemeMode;
}
