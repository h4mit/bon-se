import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import {
   isSupportedLocale,
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';

/**
 * The router only starts after every app initializer has resolved, so the lazy
 * shell chunks and the portal context request would otherwise wait for them.
 * Both are known from the URL, so they are started right away and run in
 * parallel with the initializers.
 *
 * Nothing here changes behavior: `PortalRouteContextService.load` caches its
 * promise per portal/locale, and the route guard asks for the same key.
 */
@Injectable({ providedIn: 'root' })
export class PortalBootstrapWarmup {
   private readonly runtime = inject(RuntimeConfigService);
   private readonly routeContext = inject(PortalRouteContextService);
   private readonly doc = inject(DOCUMENT);

   start(): void {
      const [, rawPortal, rawLang] = this.doc.location.pathname.split('/');
      const portalName = this.decode(rawPortal);
      const lang = this.decode(rawLang);
      if (portalName && lang && isSupportedLocale(lang)) {
         void import('@metabase-workspace/shell').catch(() => undefined);
         void this.runtime
            .initializeRouteContext()
            .then(() => this.routeContext.load(portalName, lang))
            .catch(() => undefined);
      }
   }

   private decode(segment: string | undefined): string {
      if (!segment) return '';
      try {
         return decodeURIComponent(segment);
      } catch {
         return '';
      }
   }
}
