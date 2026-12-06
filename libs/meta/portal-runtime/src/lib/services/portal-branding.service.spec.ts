import { TestBed } from '@angular/core/testing';
import type { RuntimeConfig } from '@metabase-workspace/meta/core';
import { PortalBrandingService } from './portal-branding.service';

/** A deployment's runtime configuration, as /config/runtime-config.json. */
const runtimeConfig: RuntimeConfig = {
   tenantId: 'metabank',
   locale: 'fa',
   theme: 'default',
   settings: { currencyBase: 'irr', fontScale: 'md', fontFamily: 'yekan-bakh' },
   features: { dashboard: { enabled: true } }
};

describe('PortalBrandingService', () => {
   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: []
      });
      document.head
         .querySelectorAll(
            'link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"], link[rel="canonical"], meta[name="description"], meta[name="robots"], meta[property^="og:"], meta[name^="twitter:"], script[data-portal-seo="true"]'
         )
         .forEach(link => link.remove());
   });

   afterEach(() => vi.restoreAllMocks());

   it('applies the portal favicon and SEO metadata', () => {
      const existing = document.createElement('link');
      existing.rel = 'icon';
      existing.type = 'image/x-icon';
      existing.href = '/favicon.ico';
      document.head.appendChild(existing);

      TestBed.inject(PortalBrandingService).apply({
         ...runtimeConfig,
         tenantId: 'demo',
         branding: {
            displayName: 'Demo',
            shortName: 'Demo Bank',
            slogan: 'بانکداری هوشمند',
            seoTitle: 'عنوان اختصاصی Demo',
            seoDescription: 'توضیحات اختصاصی Demo',
            keywords: ['بانکداری', 'شعبه مجازی'],
            shareImage: 'share-image-id',
            indexable: false,
            favicon: 'favicon-id',
            logoUrls: { sidebar: '/api/assets/asset-id' }
         },
         domains: ['demo.example.ir']
      });

      const icon = document.head.querySelector<HTMLLinkElement>(
         'link[rel="icon"][data-portal-branding="true"]'
      );
      expect(icon?.getAttribute('type')).toBeNull();
      expect(icon?.href).toContain('/api/assets/favicon-id');
      expect(document.head.querySelectorAll('link[rel="icon"]')).toHaveLength(
         1
      );
      expect(document.title).toBe('عنوان اختصاصی Demo');
      expect(
         document.head.querySelector<HTMLMetaElement>(
            'meta[name="description"]'
         )?.content
      ).toBe('توضیحات اختصاصی Demo');
      expect(
         document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')
            ?.content
      ).toBe('noindex, nofollow');
      expect(
         document.head.querySelector<HTMLMetaElement>('meta[name="keywords"]')
            ?.content
      ).toBe('بانکداری, شعبه مجازی');
      expect(
         document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
            ?.href
      ).toBe('https://demo.example.ir/demo/fa/');
      expect(
         document.head.querySelector<HTMLMetaElement>(
            'meta[property="og:image"]'
         )?.content
      ).toContain('/api/assets/share-image-id');
      expect(
         document.head.querySelector<HTMLScriptElement>(
            'script[data-portal-seo="true"]'
         )?.textContent
      ).toContain('"@type":"WebSite"');
   });

   it('replaces portal icons and restores the default without keeping stale links', () => {
      const branding = TestBed.inject(PortalBrandingService);
      for (const rel of ['icon', 'shortcut icon']) {
         const link = document.createElement('link');
         link.rel = rel;
         link.href = '/old.ico';
         document.head.appendChild(link);
      }
      for (const value of [
         'portal-a',
         '/api/assets/portal-b',
         undefined,
         '//external.example/icon.png'
      ]) {
         branding.applyFavicon(value);
         const icons =
            document.head.querySelectorAll<HTMLLinkElement>(
               'link[rel~="icon"]'
            );
         expect(icons).toHaveLength(1);
         expect(icons[0].getAttribute('href')).toBe(
            value === 'portal-a'
               ? `${location.origin}/api/assets/portal-a`
               : value === '/api/assets/portal-b'
                 ? `${location.origin}/api/assets/portal-b`
                 : '/favicon.ico?v=3'
         );
      }
   });

   it.each([
      ['fa', 'بن سه', 'سرعت، پایداری، یکپارچگی'],
      ['en', 'Bon3', 'Speed, Stability, Integration']
   ] as const)('uses Bon3 defaults for %s', (locale, title, slogan) => {
      const branding = TestBed.inject(PortalBrandingService);
      branding.apply({ ...runtimeConfig, locale });
      expect(document.title).toBe(title);
      expect(
         document
            .querySelector('meta[name="description"]')
            ?.getAttribute('content')
      ).toBe(slogan);
      expect(
         document.head.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href
      ).toContain('/favicon.ico');
      expect(
         document.head.querySelector<HTMLLinkElement>(
            'link[rel="apple-touch-icon"]'
         )?.href
      ).toContain('/icons/icon-192.png?v=3');
      expect(
         document.head.querySelector<HTMLLinkElement>('link[rel="manifest"]')
            ?.href
      ).toContain('/manifest.webmanifest');
   });
});
