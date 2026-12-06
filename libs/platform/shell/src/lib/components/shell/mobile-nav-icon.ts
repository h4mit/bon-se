import type { MobileNavIcon } from '../../types/shell.types';
import type { PortalMenuItem } from '@bon3/control-client';

const ASSET_ID =
   /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LEGACY_ASSET_KEY = /^[A-Za-z0-9_=-]{10,128}$/;

/** Only stored animation assets, image URLs and plain text reach the template. */
export function mobileNavIcon(
   item: Pick<PortalMenuItem, 'icon' | 'iconType'>
): MobileNavIcon {
   const value = typeof item.icon === 'string' ? item.icon.trim() : '';
   if (item.iconType === 'lottie') return { animation: storedAssetUrl(value) };
   const image = staticImageUrl(value);
   if (image) return { image };
   return /^[\p{L}\p{N} _-]{1,32}$/u.test(value) ? { text: value } : {};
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
