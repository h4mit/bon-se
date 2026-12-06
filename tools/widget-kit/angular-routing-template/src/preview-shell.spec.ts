import { describe, expect, it } from 'vitest';
import {
   installPreviewShell,
   isPreviewFullBleed,
   PREVIEW_BOTTOM_CLEARANCE_PX
} from './preview-shell';

describe('preview shell', () => {
   it('defines the clearance the real shell exposes and draws a stand-in bar', () => {
      installPreviewShell(document);

      expect(
         document.documentElement.style.getPropertyValue(
            '--shell-bottom-clearance'
         )
      ).toBe(`${PREVIEW_BOTTOM_CLEARANCE_PX}px`);
      expect(document.body.style.margin).toBe('0px');
      expect(document.body.style.paddingBottom).toBe('86px');
      expect(document.getElementById('mbw-preview-shell-nav')).not.toBeNull();
   });

   it('is idempotent', () => {
      installPreviewShell(document);
      installPreviewShell(document);

      expect(document.querySelectorAll('#mbw-preview-shell-nav')).toHaveLength(
         1
      );
   });

   it('matches the 70px bar plus 16px gap of the portal navigation', () => {
      expect(PREVIEW_BOTTOM_CLEARANCE_PX).toBe(86);
   });

   it('previews a page without the navigation when full bleed', () => {
      installPreviewShell(document);
      installPreviewShell(document, { fullBleed: true });

      expect(
         document.documentElement.style.getPropertyValue(
            '--shell-bottom-clearance'
         )
      ).toBe('0px');
      expect(document.body.style.paddingBottom).toBe('0px');
      expect(document.getElementById('mbw-preview-shell-nav')).toBeNull();
   });

   it('reads isFullBleed from the widget element in index.html as a boolean', () => {
      const read = (html: string) => {
         const host = document.createElement('div');
         host.innerHTML = html;
         return isPreviewFullBleed(host.firstElementChild);
      };

      expect(read('<mbw-preview isFullBleed="true"></mbw-preview>')).toBe(true);
      expect(read('<mbw-preview isFullBleed></mbw-preview>')).toBe(true);
      expect(read('<mbw-preview isFullBleed="false"></mbw-preview>')).toBe(
         false
      );
      expect(read('<mbw-preview></mbw-preview>')).toBe(false);
      expect(isPreviewFullBleed(null)).toBe(false);
   });
});
