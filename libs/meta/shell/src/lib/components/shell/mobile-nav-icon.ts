import type { BottomNavigationItem } from '@teyf/design-system/banking/bottom-navigation';
import type { PortalMenuItem } from '@metabase-workspace/control/client';

const ASSET_ID =
   /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LEGACY_ASSET_KEY = /^[A-Za-z0-9_=-]{10,128}$/;
const FALLBACK_ICON =
   '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 12h6"/></svg>';

/** Teyf renders `icon` with unsafeHTML, so only host-created markup reaches it. */
export function mobileNavIcon(
   item: Pick<PortalMenuItem, 'icon' | 'iconType'>
): Pick<BottomNavigationItem, 'icon' | 'activeIcon' | 'lottie'> {
   const value = typeof item.icon === 'string' ? item.icon.trim() : '';
   if (item.iconType === 'lottie') {
      const lottie = storedAssetUrl(value);
      return { icon: FALLBACK_ICON, activeIcon: FALLBACK_ICON, lottie };
   }

   const imageUrl = staticImageUrl(value);
   if (imageUrl) {
      const src = escapeHtml(imageUrl);
      return {
         icon: `<img src="${src}" alt="" aria-hidden="true" class="mobile-nav-img" />`,
         activeIcon: `<img src="${src}" alt="" aria-hidden="true" class="mobile-nav-img active-filter" />`
      };
   }

   if (/^[\p{L}\p{N} _-]{1,32}$/u.test(value)) {
      const icon = `<span aria-hidden="true">${escapeHtml(value)}</span>`;
      return { icon, activeIcon: icon };
   }

   return { icon: FALLBACK_ICON, activeIcon: FALLBACK_ICON };
}

function storedAssetUrl(value: string): string | undefined {
   if (ASSET_ID.test(value)) return `/api/assets/${value}`;
   const match = /^\/api\/assets\/([^/?#]+)$/.exec(value);
   return match && ASSET_ID.test(match[1])
      ? `/api/assets/${match[1]}`
      : undefined;
}

function staticImageUrl(value: string): string | undefined {
   const stored = storedAssetUrl(value);
   if (stored) return stored;
   if (LEGACY_ASSET_KEY.test(value)) {
      return `/api/assets/${encodeURIComponent(value)}`;
   }
   try {
      const url = new URL(value);
      return (url.protocol === 'https:' || url.protocol === 'http:') &&
         !url.username &&
         !url.password
         ? url.href
         : undefined;
   } catch {
      return undefined;
   }
}

function escapeHtml(value: string): string {
   return value.replace(/[&<>"']/g, char => {
      switch (char) {
         case '&':
            return '&amp;';
         case '<':
            return '&lt;';
         case '>':
            return '&gt;';
         case '"':
            return '&quot;';
         default:
            return '&#39;';
      }
   });
}
