import { TestBed } from '@angular/core/testing';
import { WidgetArtifactLoaderService } from './widget-artifact-loader.service';

describe('WidgetArtifactLoaderService', () => {
   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: []
      });
      document.head
         .querySelectorAll('link[rel="prefetch"]')
         .forEach(link => link.remove());
   });

   it('prefetches unique widget scripts without executing them', () => {
      const browser = window as Window & {
         requestIdleCallback?: (callback: () => void) => number;
      };
      const originalRequestIdleCallback = browser.requestIdleCallback;
      browser.requestIdleCallback = callback => {
         callback({
            didTimeout: false,
            timeRemaining: () => 50
         });
         return 1;
      };
      const service = TestBed.inject(WidgetArtifactLoaderService);

      service.preload(['/widgets/example.js', '/widgets/example.js']);

      const links = document.head.querySelectorAll('link[rel="prefetch"]');
      expect(links).toHaveLength(1);
      expect((links[0] as HTMLLinkElement).as).toBe('script');
      expect((links[0] as HTMLLinkElement).href).toContain(
         '/widgets/example.js'
      );
      expect(
         document.head.querySelector('script[src*="/widgets/example.js"]')
      ).toBeNull();
      browser.requestIdleCallback = originalRequestIdleCallback;
   });

   it('prefetches BFF widget assets from the current portal origin', () => {
      const browser = window as Window & {
         requestIdleCallback?: (callback: () => void) => number;
      };
      const originalRequestIdleCallback = browser.requestIdleCallback;
      browser.requestIdleCallback = callback => {
         callback({
            didTimeout: false,
            timeRemaining: () => 50
         });
         return 1;
      };
      const service = TestBed.inject(WidgetArtifactLoaderService);

      service.preload([
         'https://old-control.example/api/assets/widget-release-id'
      ]);

      const link = document.head.querySelector<HTMLLinkElement>(
         'link[rel="prefetch"]'
      );
      expect(link?.href).toBe(
         `${window.location.origin}/api/assets/widget-release-id`
      );
      browser.requestIdleCallback = originalRequestIdleCallback;
   });
});
