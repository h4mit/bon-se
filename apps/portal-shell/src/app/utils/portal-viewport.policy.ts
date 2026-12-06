import type {
   PortalRouteAccessError,
   RuntimeChannel
} from '@metabase-workspace/meta/core';

export const MAX_TABLET_VIEWPORT_WIDTH = 1024;
export const PORTAL_VIEWPORT_DENIED_CODE = 'portal_viewport_denied';

export function portalViewportDeniedError(): PortalRouteAccessError {
   return {
      status: 403,
      code: PORTAL_VIEWPORT_DENIED_CODE,
      message: {
         fa: 'این پورتال در حالت موبایل یا PWA فقط تا اندازه تبلت قابل استفاده است.',
         en: 'This mobile or PWA portal is available only on tablet-sized and smaller screens.'
      }
   };
}

export function isPortalViewportAllowed(
   channel: RuntimeChannel,
   viewportWidth: number
): boolean {
   return (
      !['pwa', 'android', 'ios'].includes(channel) ||
      viewportWidth <= MAX_TABLET_VIEWPORT_WIDTH
   );
}
