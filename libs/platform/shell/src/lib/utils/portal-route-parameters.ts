import type { PortalRouteParameters } from '../types/portal-route-parameters.types';
import type { ActivatedRouteSnapshot } from '@angular/router';

export function portalRouteParameters(
   route: ActivatedRouteSnapshot
): PortalRouteParameters {
   const snapshots: ActivatedRouteSnapshot[] = [];
   let current: ActivatedRouteSnapshot | null = route;
   while (current) {
      snapshots.unshift(current);
      current = current.parent;
   }
   return {
      portalName: routeParameter(snapshots, 'portalName'),
      lang: routeParameter(snapshots, 'lang')
   };
}

function routeParameter(
   snapshots: ActivatedRouteSnapshot[],
   name: string
): string {
   return (
      snapshots
         .map(snapshot => snapshot.paramMap?.get(name))
         .find((value): value is string => Boolean(value)) ?? ''
   );
}
