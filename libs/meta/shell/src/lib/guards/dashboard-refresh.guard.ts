import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import {
   AppSettingsService,
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { PortalBrandingService } from '@metabase-workspace/meta/portal-runtime';

import {
   pagePreviewToken,
   PortalMenuService,
   ServiceCategoryService
} from '@metabase-workspace/control/client';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';
import { readSessionMarker } from '../portal-auth/utils/portal-viewer';

export const dashboardRefreshGuard: CanActivateFn = async (_route, state) => {
   const runtime = inject(RuntimeConfigService);
   const routeContext = inject(PortalRouteContextService);
   const settings = inject(AppSettingsService);
   const branding = inject(PortalBrandingService);
   const auth = inject(PortalAuthService);
   const router = inject(Router);
   const menu = inject(PortalMenuService);
   const services = inject(ServiceCategoryService);
   const { tenantId, locale } = runtime.config();

   const contextStatus = await routeContext.load(tenantId, locale);
   if (contextStatus !== 'ready') return false;
   // Admin draft previews carry no portal session (see portalAuthGuard).
   const preview = !!pagePreviewToken(state?.url);
   const authenticationRequired =
      !!routeContext.context()?.authenticationRequired && !preview;
   const dashboard = runtime.portalRoute('dashboard');
   const entering = !isWithin(router.url, dashboard);
   // A widget flow inside the dashboard (`dashboard/**`, e.g. KYC) that
   // returns to the dashboard itself may have changed the viewer.
   const returning = !entering && pathOf(state?.url ?? '') === dashboard;
   if (
      (entering || returning) &&
      (authenticationRequired || readSessionMarker() !== null)
   ) {
      // /me reloads roles and KYC level; a changed viewer refreshes menus,
      // services and pages and remounts widgets for it.
      const signedIn = await auth.refreshSession(
         router.currentNavigation()?.id
      );
      if (authenticationRequired && !signedIn) {
         return router.createUrlTree(['/', tenantId, locale, 'login']);
      }
   }
   // Navigation inside the dashboard keeps its menus, runtime and branding.
   if (!entering) return true;
   // Fresh menus each time the dashboard is opened; the page itself is
   // loaded by the new component.
   menu.refresh();
   services.refresh();
   const channel = routeContext.context()?.channel;
   if (channel) runtime.setPortalChannel(channel);

   await runtime.load();
   const config = runtime.config();
   settings.hydrate(config);
   branding.apply(config);
   return true;
};

function pathOf(url: string): string {
   return url.split(/[?#]/, 1)[0];
}

/** Whether `url` is `base` or below it, ignoring query and fragment. */
function isWithin(url: string, base: string): boolean {
   const path = pathOf(url);
   return path === base || path.startsWith(`${base}/`);
}
