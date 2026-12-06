import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { normalizeWidgetScriptUrl } from '@metabase-workspace/meta/widget-runtime';

@Injectable({ providedIn: 'root' })
export class WidgetArtifactLoaderService {
   private readonly doc = inject(DOCUMENT);
   private readonly prefetched = new Set<string>();

   /**
    * Warms the browser cache without executing widget bundles. Widget scripts
    * are still injected on demand by ScriptLoaderService when their slot mounts.
    */
   preload(urls: string[]): void {
      if (this.canPrefetch()) {
         const uniqueUrls = [...new Set(urls.filter(Boolean))];
         if (uniqueUrls.length) {
            this.whenIdle(() => uniqueUrls.forEach(url => this.prefetch(url)));
         }
      }
   }

   private prefetch(url: string): void {
      const absoluteUrl = new URL(
         normalizeWidgetScriptUrl(url),
         this.doc.baseURI
      ).toString();
      if (!this.prefetched.has(absoluteUrl)) {
         const link = this.doc.createElement('link');
         link.rel = 'prefetch';
         link.as = 'script';
         link.href = absoluteUrl;
         link.crossOrigin = 'anonymous';
         this.doc.head.appendChild(link);
         this.prefetched.add(absoluteUrl);
      }
   }

   private canPrefetch(): boolean {
      const connection = navigator as Navigator & {
         connection?: {
            saveData?: boolean;
            effectiveType?: string;
         };
      };
      return (
         !connection.connection?.saveData &&
         !['slow-2g', '2g'].includes(connection.connection?.effectiveType ?? '')
      );
   }

   private whenIdle(callback: () => void): void {
      const browser = window as Window & {
         requestIdleCallback?: (
            callback: () => void,
            options?: { timeout: number }
         ) => number;
      };
      if (browser.requestIdleCallback) {
         browser.requestIdleCallback(callback, { timeout: 2_000 });
      } else {
         window.setTimeout(callback, 1_000);
      }
   }
}
