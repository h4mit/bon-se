import { createPortalManifest } from './portal-manifest';

describe('createPortalManifest', () => {
   it('isolates each portal installation and uses install-safe icons', () => {
      const manifest = createPortalManifest({
         tenantId: 'meta bank',
         locale: 'fa',
         name: 'بن سه',
         shortName: 'بن سه',
         description: 'شعبه مجازی بن سه',
         themeColor: '#26619C',
         backgroundColor: '#F8FAFC',
         origin: 'https://example.test'
      });

      expect(manifest).toMatchObject({
         id: 'https://example.test/meta%20bank/fa/',
         name: 'بن سه',
         short_name: 'بن سه',
         scope: 'https://example.test/meta%20bank/fa/',
         start_url: 'https://example.test/meta%20bank/fa/',
         dir: 'rtl',
         lang: 'fa',
         icons: [
            {
               src: 'https://example.test/icons/icon-192.png?v=4',
               sizes: '192x192',
               type: 'image/png',
               purpose: 'any'
            },
            {
               src: 'https://example.test/icons/icon-512.png?v=4',
               sizes: '512x512',
               type: 'image/png',
               purpose: 'any'
            },
            {
               src: 'https://example.test/icons/icon-maskable-192.png?v=4',
               sizes: '192x192',
               type: 'image/png',
               purpose: 'maskable'
            },
            {
               src: 'https://example.test/icons/icon-maskable-512.png?v=4',
               sizes: '512x512',
               type: 'image/png',
               purpose: 'maskable'
            }
         ]
      });
   });

   it('uses absolute icon URLs for blob-backed manifests', () => {
      const manifest = createPortalManifest({
         tenantId: 'demo',
         locale: 'en',
         name: 'Demo',
         shortName: 'Demo',
         description: 'Demo portal',
         themeColor: '#26619C',
         backgroundColor: '#F8FAFC',
         origin: 'https://example.test'
      });

      expect(manifest['dir']).toBe('ltr');
      expect(manifest['icons']).toHaveLength(4);
   });
});
