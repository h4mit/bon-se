import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

/**
 * Counts completed in-app navigations since boot. A page opened directly (PWA
 * launch, deep link) that was redirected to an error page has exactly one, so
 * there is nothing in the app to go back to.
 */
@Injectable({ providedIn: 'root' })
export class NavigationHistory {
   private completed = 0;

   constructor() {
      inject(Router).events.subscribe(event => {
         if (event instanceof NavigationEnd) this.completed++;
      });
   }

   canGoBack(): boolean {
      return this.completed > 1;
   }
}
