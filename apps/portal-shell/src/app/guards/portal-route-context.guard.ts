import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import {
   AppSettingsService,
   isSupportedLocale,
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { PortalBrandingService } from '@metabase-workspace/meta/portal-runtime';
import {
   isPortalViewportAllowed,
   portalViewportDeniedError
} from '../utils/portal-viewport.policy';

/**
 * Applies URL-owned context and verifies that the requested portal exists.
 * Only a definitive portal 404 redirects here. The shell authorization guard
 * fails closed when this minimal context is unavailable.
 */
export const portalRouteContextGuard: CanActivateFn = async (route, state) => {
   const portalName = route.paramMap.get('portalName');
   const lang = route.paramMap.get('lang');
   if (!portalName || !lang || !isSupportedLocale(lang)) return true;

   const runtime = inject(RuntimeConfigService);
   const router = inject(Router);
   runtime.setRouteContext(portalName, lang);
   inject(AppSettingsService).hydrate(runtime.config());
   const routeContext = inject(PortalRouteContextService);
   const branding = inject(PortalBrandingService);
   branding.applyFavicon();
   const status = await routeContext.load(portalName, lang);
   branding.applyFavicon(
      status === 'ready' ? routeContext.context()?.favicon : undefined
   );
   if (status === 'not_found') {
      return router.createUrlTree(['/not-found'], {
         queryParams: { portal: portalName, lang }
      });
   }
   if (status === 'forbidden') return router.createUrlTree(['/forbidden']);
   const channel = routeContext.context()?.channel;
   if (status === 'ready' && channel) {
      runtime.setPortalChannel(channel);
      const viewportWidth = globalThis.innerWidth;
      if (
         typeof viewportWidth === 'number' &&
         !isPortalViewportAllowed(channel, viewportWidth)
      ) {
         routeContext.setLocalAccessDenied(portalViewportDeniedError());
         return router.createUrlTree(['/forbidden'], {
            queryParams: { returnUrl: state.url }
         });
      }
      routeContext.clearLocalAccessDenied();
   }
   return true;
};
