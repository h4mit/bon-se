import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PortalAuthService } from '../services/portal-auth.service';
import { PortalRouteContextService } from '@metabase-workspace/meta/core';
import { portalRouteParameters } from '../../utils/portal-route-parameters';
import { pagePreviewToken } from '@metabase-workspace/control/client';

export const portalAuthGuard: CanActivateFn = async (route, state) => {
   const auth = inject(PortalAuthService);
   const portalContext = inject(PortalRouteContextService);
   const router = inject(Router);
   const routeParameters = portalRouteParameters(route);
   const activeContext = portalContext.context();
   const portalName = routeParameters.portalName || activeContext?.portalName;
   const lang = routeParameters.lang || activeContext?.locale || 'fa';
   if (!portalName || !lang) return false;
   const status = await portalContext.load(portalName, lang);
   const context = portalContext.context();
   if (status !== 'ready' || !context || context.portalName !== portalName) {
      return false;
   }
   const navigationId = router.getCurrentNavigation()?.id;
   // The auth widget signs in/out directly against the BFF. Picking that up
   // here (also on public portals) swaps per-user menus, services and pages
   // before the next screen renders, instead of on the next full reload.
   await auth.syncSession(navigationId);
   if (!context.authenticationRequired) return true;
   // Admin draft preview (Control Portal iframe): the server authorizes the
   // draft with the preview token, and the admin has no portal session here.
   if (pagePreviewToken(state?.url)) return true;

   if (await auth.ensureSession(navigationId)) return true;
   return router.createUrlTree(['/', portalName, lang, 'login']);
};
