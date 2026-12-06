export type PortalTheme = 'light' | 'dark';

export interface PortalThemeOption {
   value: PortalTheme;
   label: string;
}

export interface PortalUserThemePreference {
   portalName: string;
   name: string;
}
