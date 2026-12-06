import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { NavigationHistory } from '../services/navigation-history.service';

/**
 * Goes back inside the app. A PWA or deep link opened straight on an error
 * page has no in-app history, so `location.back()` would leave the app or do
 * nothing; go to `homeUrl` instead.
 */
export function goBackOrHome(
   location: Location,
   router: Router,
   history: Pick<NavigationHistory, 'canGoBack'>,
   homeUrl: string
): void {
   if (history.canGoBack()) {
      location.back();
   } else {
      void router.navigateByUrl(homeUrl, { replaceUrl: true });
   }
}
