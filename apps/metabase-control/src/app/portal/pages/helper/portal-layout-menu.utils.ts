import type {
   MenuRouteState,
   MenuCategory
} from '../types/portal-layout-menu.utils.types';

/**
 * Menu entry state per route. Disabling a service in the menu must stop
 * its page and its widgets' API calls too, not just hide the entry.
 */
export function menuRouteState(categories: MenuCategory[]): MenuRouteState {
   const state: MenuRouteState = { active: new Set(), inactive: new Set() };
   for (const category of categories) {
      for (const service of category.services ?? []) {
         if (!service.route) continue;
         const live = category.isActive !== false && service.isActive !== false;
         (live ? state.active : state.inactive).add(
            normalizeRoute(service.route)
         );
      }
   }
   return state;
}

/**
 * Published, and not switched off in the menu: a page whose menu entries are
 * all disabled is treated like an inactive page. Pages without a menu entry,
 * or with at least one active entry, stay live.
 */
export function isLivePage(
   page: { status: string; pageName: string; path?: string },
   menu: MenuRouteState
): boolean {
   if (page.status !== 'published') return false;
   const routes = [page.path, page.pageName]
      .filter((route): route is string => !!route)
      .map(normalizeRoute);
   if (routes.some(route => menu.active.has(route))) return true;
   return !routes.some(route => menu.inactive.has(route));
}

export function normalizeRoute(route: string): string {
   return route.replace(/^\/+|\/+$/g, '');
}
