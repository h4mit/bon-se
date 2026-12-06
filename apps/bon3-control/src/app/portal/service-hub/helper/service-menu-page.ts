import { normalizeRoute } from '../../pages/helper/portal-layout-menu.utils';
import type { ServiceMenuPageCandidate } from '../types/service-menu-page.types';

/** Resolves a service deep-link such as `profile/contacts` to its owner page. */
export function serviceMenuPage<T extends ServiceMenuPageCandidate>(
   pages: readonly T[],
   serviceRoute: string
): T | undefined {
   const route = normalizeRoute(serviceRoute);
   if (route.startsWith('services/')) return undefined;
   return pages
      .map(page => ({
         page,
         route: normalizeRoute(String(page.path || page.pageName || ''))
      }))
      .filter(candidate =>
         candidate.route
            ? route === candidate.route ||
              route.startsWith(`${candidate.route}/`)
            : false
      )
      .sort((left, right) => right.route.length - left.route.length)[0]?.page;
}
