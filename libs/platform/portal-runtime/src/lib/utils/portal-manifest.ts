import type { PortalManifestOptions } from '../types/portal-manifest.types';

export function createPortalManifest(
   options: PortalManifestOptions
): Record<string, unknown> {
   const portalRoot = new URL(
      `/${encodeURIComponent(options.tenantId)}/${encodeURIComponent(options.locale)}/`,
      options.origin
   ).href;
   const icon = (name: string): string =>
      new URL(`/icons/${name}?v=4`, options.origin).href;

   return {
      id: portalRoot,
      name: options.name,
      short_name: options.shortName,
      description: options.description,
      theme_color: options.themeColor,
      background_color: options.backgroundColor,
      display: 'standalone',
      scope: portalRoot,
      start_url: portalRoot,
      dir: options.locale === 'fa' ? 'rtl' : 'ltr',
      lang: options.locale,
      orientation: 'portrait-primary',
      categories: ['finance', 'productivity'],
      icons: [
         {
            src: icon('icon-192.png'),
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
         },
         {
            src: icon('icon-512.png'),
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
         },
         {
            src: icon('icon-maskable-192.png'),
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
         },
         {
            src: icon('icon-maskable-512.png'),
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
         }
      ]
   };
}
