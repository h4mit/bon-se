import { mobileNavIcon } from './mobile-nav-icon';

const id = '019a02f4-c088-7e37-8ed4-961afe33862c';

describe('mobileNavIcon', () => {
   it('loads published animations from the BFF asset route', () => {
      for (const icon of [id, `/api/assets/${id}`]) {
         expect(mobileNavIcon({ icon, iconType: 'lottie' })).toEqual({
            animation: `/api/assets/${id}`
         });
      }
      for (const icon of [
         'https://example.test/logo.lottie',
         '../logo',
         '<img src=x>'
      ]) {
         expect(
            mobileNavIcon({ icon, iconType: 'lottie' }).animation
         ).toBeUndefined();
      }
   });

   it('resolves stored, legacy and external images for a native img element', () => {
      for (const icon of [id, 'legacyAssetKey123']) {
         expect(mobileNavIcon({ icon, iconType: 'static' })).toEqual({
            image: `/api/assets/${icon}`
         });
      }
      expect(
         mobileNavIcon({
            icon: 'https://example.test/icon.svg?name="bad"&size=24'
         })
      ).toEqual({
         image: 'https://example.test/icon.svg?name=%22bad%22&size=24'
      });
   });

   it('renders legacy names as plain text and rejects executable content', () => {
      expect(mobileNavIcon({ icon: 'PAGE' })).toEqual({ text: 'PAGE' });
      for (const icon of [
         '<svg onload="alert(1)"></svg>',
         'javascript:alert(1)',
         'data:image/svg+xml,<svg/>'
      ]) {
         expect(mobileNavIcon({ icon })).toEqual({});
      }
   });
});
