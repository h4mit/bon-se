/**
 * Development-only imitation of the portal shell layout, so widgets are
 * developed against the same constraints they meet in production.
 *
 * The real shell reserves room for its fixed mobile navigation and exposes it
 * as `--shell-bottom-clearance`. This preview draws a stand-in bar of the same
 * height and defines the same variable. It is never part of the widget bundle.
 *
 * Not every portal page has that navigation. Set `isFullBleed="true"` on the
 * widget element in `index.html` to preview such a page: no bar and a `0px`
 * clearance. `"false"` or no attribute keeps the bar.
 */
export const PREVIEW_NAV_HEIGHT_PX = 70;
export const PREVIEW_NAV_INSET_PX = 16;
export const PREVIEW_BOTTOM_CLEARANCE_PX =
   PREVIEW_NAV_HEIGHT_PX + PREVIEW_NAV_INSET_PX;

export const PREVIEW_FULL_BLEED_ATTRIBUTE = 'isFullBleed';

const NAV_ID = 'b3w-preview-shell-nav';

/** Boolean attribute: absent or `"false"` is false; bare or `"true"` is true. */
export function isPreviewFullBleed(element: Element | null): boolean {
   const value = element?.getAttribute(PREVIEW_FULL_BLEED_ATTRIBUTE);
   if (value == null) return false;
   return value.trim().toLowerCase() !== 'false';
}

export function installPreviewShell(
   doc: Document,
   { fullBleed = false }: { fullBleed?: boolean } = {}
): void {
   // Browsers add an 8px body margin by default. The real portal resets it;
   // mirror that host layout only in the standalone development preview.
   doc.body.style.margin = '0';
   // Like the portal, keep the end of the page clear of the navigation; the
   // widget itself never adds this space.
   doc.body.style.paddingBottom = fullBleed
      ? '0px'
      : `${PREVIEW_BOTTOM_CLEARANCE_PX}px`;
   doc.documentElement.style.setProperty(
      '--shell-bottom-clearance',
      fullBleed ? '0px' : `${PREVIEW_BOTTOM_CLEARANCE_PX}px`
   );
   if (fullBleed) {
      doc.getElementById(NAV_ID)?.remove();
      return;
   }
   if (doc.getElementById(NAV_ID)) return;

   const nav = doc.createElement('div');
   nav.id = NAV_ID;
   nav.setAttribute('aria-hidden', 'true');
   nav.textContent = 'Portal bottom navigation (preview)';
   Object.assign(nav.style, {
      position: 'fixed',
      insetInline: '12px',
      bottom: `${PREVIEW_NAV_INSET_PX}px`,
      height: `${PREVIEW_NAV_HEIGHT_PX}px`,
      display: 'grid',
      placeItems: 'center',
      borderRadius: '28px',
      background: '#ffffff',
      boxShadow: '0 0 20px rgba(0, 0, 0, 0.12)',
      color: '#64748b',
      font: '12px system-ui, sans-serif',
      pointerEvents: 'none',
      zIndex: '1000'
   });
   doc.body.appendChild(nav);
}
