import type { PortalThemeDefinition } from '../types/portal-manager.types';

export function paletteNameError(
   name: string,
   themes: PortalThemeDefinition[],
   current?: string
): string {
   if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) return 'error.name';
   if (name !== current && themes.some(theme => theme.name === name))
      return 'error.duplicate';
   return '';
}

export function themeTokensJson(theme: PortalThemeDefinition): string {
   const tokens = Object.fromEntries(
      Object.entries(theme.tokens).sort(([a], [b]) => a.localeCompare(b))
   );
   return `${JSON.stringify({ palette: theme.name, tokens }, null, 2)}\n`;
}

export function exportThemeTokens(theme: PortalThemeDefinition): void {
   const url = URL.createObjectURL(
      new Blob([themeTokensJson(theme)], { type: 'application/json' })
   );
   const link = document.createElement('a');
   link.href = url;
   link.download = `palette-${theme.name}.json`;
   link.click();
   URL.revokeObjectURL(url);
}
