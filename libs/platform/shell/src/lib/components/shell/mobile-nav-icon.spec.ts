import { mobileNavIcon } from './mobile-nav-icon';

const ASSET_ID = '019a02f4-c088-7e37-8ed4-961afe33862c';

describe('mobileNavIcon', () => {
   it('maps a stored .lottie page icon to Teyf with a static fallback', () => {
      const icon = mobileNavIcon({ icon: ASSET_ID, iconType: 'lottie' });

      expect(icon.lottie).toBe(`/api/assets/${ASSET_ID}`);
      expect(icon.icon).toContain('<svg');
      expect(icon.activeIcon).toBe(icon.icon);
      expect(icon.icon).not.toContain(ASSET_ID);
   });

   it('does not pass an invalid animation URL or portal markup to Teyf', () => {
      const icon = mobileNavIcon({
         icon: '<img src=x onerror=alert(1)>',
         iconType: 'lottie'
      });

      expect(icon.lottie).toBeUndefined();
      expect(icon.icon).toContain('<svg');
      expect(icon.icon).not.toContain('onerror');
   });

   it('renders existing image assets with escaped host-created markup', () => {
      const stored = mobileNavIcon({ icon: ASSET_ID, iconType: 'static' });
      expect(stored.icon).toContain(`src="/api/assets/${ASSET_ID}"`);
      expect(stored.lottie).toBeUndefined();

      const legacy = mobileNavIcon({
         icon: 'legacyAssetKey123',
         iconType: 'static'
      });
      expect(legacy.icon).toContain('src="/api/assets/legacyAssetKey123"');

      const external = mobileNavIcon({
         icon: 'https://cdn.example.test/icon.svg?name="bad"&size=24',
         iconType: 'static'
      });
      expect(external.icon).toContain('%22bad%22&amp;size=24');
      expect(external.icon).not.toContain(
         'src="https://cdn.example.test/icon.svg?name="bad"'
      );
   });

   it('uses a safe fallback instead of untrusted SVG or executable URLs', () => {
      for (const value of [
         '<svg onload="alert(1)"></svg>',
         'javascript:alert(1)',
         'data:image/svg+xml,<svg/onload=alert(1)>'
      ]) {
         const icon = mobileNavIcon({ icon: value, iconType: 'static' });
         expect(icon.icon).toContain('<svg');
         expect(icon.icon).not.toContain('alert(1)');
         expect(icon.lottie).toBeUndefined();
      }
   });

   it('keeps a legacy named icon as escaped text', () => {
      const icon = mobileNavIcon({ icon: 'PAGE', iconType: 'static' });
      expect(icon.icon).toBe('<span aria-hidden="true">PAGE</span>');
      expect(icon.lottie).toBeUndefined();
   });
});
