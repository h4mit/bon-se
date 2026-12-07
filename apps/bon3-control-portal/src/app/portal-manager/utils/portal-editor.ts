import type { PortalItem } from '../types/portal-manager.types';
import { DEFAULT_THEME_TOKENS } from './portal-brandbook';

export const PORTAL_EDITOR_SECTIONS = [
   { id: 'identity', title: 'sections.identity' },
   { id: 'discovery', title: 'seo.title' },
   { id: 'delivery', title: 'sections.delivery' },
   { id: 'assets', title: 'sections.brand' },
   { id: 'policy', title: 'auth.title' },
   { id: 'themes', title: 'brandbook' }
];

export function draftPortalAssetName(): string {
   const id =
      crypto.randomUUID?.() ??
      Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
         byte.toString(16).padStart(2, '0')
      ).join('');
   return `draft-${id}`;
}

export function portalEditorThemes(portal: PortalItem | null) {
   const brand = portal?.branding;
   const names = brand?.supportedThemes?.length
      ? brand.supportedThemes
      : ['default'];
   const themes = brand?.themes?.length
      ? brand.themes
      : names.map((name, index) => ({
           name,
           tokens:
              index === 0
                 ? { ...DEFAULT_THEME_TOKENS, ...brand?.themeTokens }
                 : {}
        }));
   return {
      themes,
      defaultTheme: brand?.defaultTheme ?? themes[0]?.name ?? 'default'
   };
}

export function portalVisitUrl(
   portalName: string,
   supportedLanguages: string[],
   authWidgetId: string
): string {
   const path = `/${portalName.trim().toLowerCase()}/${supportedLanguages[0] ?? 'fa'}/${authWidgetId ? 'login' : 'dashboard'}`;
   if (typeof window === 'undefined') return path;
   const isAndroid = /android/i.test(window.navigator.userAgent);
   const origin =
      window.location.port === '4303'
         ? `http://${isAndroid ? '10.0.2.2' : '127.0.0.1'}:4200`
         : window.location.origin;
   return `${origin}${path}`;
}
