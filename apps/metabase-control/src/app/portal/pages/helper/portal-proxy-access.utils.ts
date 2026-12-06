import {
   isPortalItemVisibleForKyc,
   type ActionBarAction,
   type PortalLayoutSchema,
   type PortalLayoutSlot,
   type ViewerClaims
} from '@metabase-workspace/control/contracts';
import type { PortalWidgetProxyAccess } from '../types/portal-layout.repository.types';
import {
   canViewPage,
   canViewPageForKyc,
   canViewSlot
} from '../policy/portal-page-access.policy';
import { widgetSlots } from './portal-layout-release.utils';
import type {
   ProxyAccessPage,
   ProxyAssignment
} from '../types/portal-proxy-access.utils.types';

/** Live pages that render one of the service's widgets, per slot. */
export function widgetAssignments(
   pages: readonly ProxyAccessPage[],
   widgetIds: readonly string[]
): ProxyAssignment[] {
   const allowed = new Set(widgetIds);
   return pages.flatMap(page =>
      widgetSlots(page.publishedSchema as PortalLayoutSchema)
         .filter(
            slot => slot.widgetId !== undefined && allowed.has(slot.widgetId)
         )
         .map(slot => ({ page, slot }))
   );
}

/**
 * Live pages whose action bar reads exactly this service path for a badge.
 * Only that GET is opened; the rest of the service stays widget-only.
 */
export function actionBarAssignments(
   pages: readonly ProxyAccessPage[],
   serviceKey: string,
   path: string
): ProxyAssignment[] {
   return pages
      .filter(page => {
         const actionBar = (
            page.publishedSchema as PortalLayoutSchema | undefined
         )?.actionBar;
         return [actionBar?.left, actionBar?.right].some(
            (action: ActionBarAction | undefined) =>
               action?.badge?.source === 'service' &&
               action.badge.serviceKey === serviceKey &&
               action.badge.path === path
         );
      })
      .map(page => ({ page }));
}

/** The viewer may call the service when any assignment is visible to them. */
export function proxyAccess(
   assignments: readonly ProxyAssignment[],
   kycEnabled: boolean,
   claims: ViewerClaims | null
): PortalWidgetProxyAccess {
   const identity = (viewer: ViewerClaims | null): boolean =>
      assignments.some(
         ({ page, slot }) =>
            canViewPage(page, viewer) && (!slot || canViewSlot(slot, viewer))
      );
   const canAccess = (viewer: ViewerClaims | null): boolean =>
      assignments.some(
         ({ page, slot }) =>
            canViewPage(page, viewer) &&
            (!slot || canViewSlot(slot, viewer)) &&
            (!kycEnabled ||
               (canViewPageForKyc(page, true, viewer?.kycLevel ?? null) &&
                  (!slot || kycVisible(slot, viewer))))
      );
   return {
      assigned: assignments.length > 0,
      allowed: canAccess(claims),
      anonymousAllowed: canAccess(null),
      kycDenied: kycEnabled && identity(claims) && !canAccess(claims)
   };
}

function kycVisible(
   slot: PortalLayoutSlot,
   viewer: ViewerClaims | null
): boolean {
   return isPortalItemVisibleForKyc(slot, viewer?.kycLevel ?? null);
}
