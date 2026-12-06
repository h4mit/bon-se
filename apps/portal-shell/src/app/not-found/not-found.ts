import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { goBackOrHome } from '../utils/navigate-back';
import { NavigationHistory } from '../services/navigation-history.service';

@Component({
   selector: 'mb-not-found',
   imports: [],
   templateUrl: './not-found.html',
   styleUrl: './not-found.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class NotFound {
   private readonly location = inject(Location);
   private readonly router = inject(Router);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly history = inject(NavigationHistory);

   goBack(): void {
      goBackOrHome(this.location, this.router, this.history, this.homeUrl());
   }

   /** An unknown portal has no dashboard, so restart from the default portal. */
   private homeUrl(): string {
      const unknownPortal = this.router.parseUrl(this.router.url).queryParams[
         'portal'
      ];
      if (unknownPortal) return '/';
      const home = this.runtime.portalRoute('dashboard');
      return home === '/not-found' ? '/' : home;
   }
}
