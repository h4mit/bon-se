import type {
   PortalBranding,
   PortalThemeDefinition
} from '@metabase-workspace/control/contracts';

const THEME_NAME = /^[a-z][a-z0-9-]{0,39}$/;
const TOKEN_NAME = /^--[a-z][a-z0-9-]{1,63}$/;

export class PortalThemeConfigError extends Error {}

export function validatePortalThemes(
   defaultTheme: string,
   themes: PortalThemeDefinition[]
): void {
   if (!themes.length) throw new PortalThemeConfigError('theme_required');
   const names = new Set<string>();
   for (const theme of themes) {
      if (!THEME_NAME.test(theme.name)) {
         throw new PortalThemeConfigError('invalid_theme_name');
      }
      if (names.has(theme.name)) {
         throw new PortalThemeConfigError('duplicate_theme_name');
      }
      names.add(theme.name);
      validateTokens(theme.tokens);
   }
   if (!names.has(defaultTheme)) {
      throw new PortalThemeConfigError('default_theme_not_supported');
   }
}

export function resolvePortalThemes(branding: Partial<PortalBranding>): {
   defaultTheme: string;
   themes: PortalThemeDefinition[];
} {
   if (branding.themes?.length) {
      const defaultTheme = branding.defaultTheme ?? branding.themes[0].name;
      return { defaultTheme, themes: branding.themes };
   }
   const names = branding.supportedThemes?.length
      ? branding.supportedThemes
      : ['default'];
   const defaultTheme = branding.defaultTheme ?? names[0];
   return {
      defaultTheme,
      themes: names.map((name, index) => ({
         name,
         tokens: index === 0 ? (branding.themeTokens ?? {}) : {}
      }))
   };
}

function validateTokens(tokens: Record<string, string>): void {
   const entries = Object.entries(tokens);
   if (entries.length > 150) {
      throw new PortalThemeConfigError('too_many_theme_tokens');
   }
   for (const [name, value] of entries) {
      if (!TOKEN_NAME.test(name) || typeof value !== 'string') {
         throw new PortalThemeConfigError('invalid_theme_token');
      }
      if (!value.trim() || value.length > 200) {
         throw new PortalThemeConfigError('invalid_theme_token_value');
      }
   }
}
