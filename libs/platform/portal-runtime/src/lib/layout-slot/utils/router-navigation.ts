import type { RouterNavigation } from '../types/router-navigation.types';
import type {
   NavigationBehaviorOptions,
   Router,
   UrlTree
} from '@angular/router';

export function isCurrentRouterUrl(
   router: Pick<Router, 'parseUrl' | 'serializeUrl' | 'url'>,
   targetUrl: string
): boolean {
   return (
      router.serializeUrl(router.parseUrl(targetUrl)) ===
      router.serializeUrl(router.parseUrl(router.url))
   );
}

export function navigateToChangedUrl(
   router: RouterNavigation,
   target: UrlTree,
   behavior?: NavigationBehaviorOptions
): void {
   if (!isCurrentRouterUrl(router, router.serializeUrl(target))) {
      if (behavior) void router.navigateByUrl(target, behavior);
      else void router.navigateByUrl(target);
   }
}
