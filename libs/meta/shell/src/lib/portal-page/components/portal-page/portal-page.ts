import {
   Component,
   computed,
   inject,
   ChangeDetectionStrategy
} from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { PageLayout } from '@metabase-workspace/meta/portal-runtime';
import {
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import {
   pagePreviewToken,
   PortalMenuService
} from '@metabase-workspace/control/client';
import { PortalLogoutService } from '../../../portal-auth/services/portal-logout.service';

export function shouldExitUnavailablePage(
   authenticationRequired: boolean,
   url: string
): boolean {
   return authenticationRequired && pagePreviewToken(url) === null;
}

@Component({
   selector: 'lib-portal-page',
   imports: [PageLayout],
   templateUrl: './portal-page.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './portal-page.scss'
})
export class PortalPage {
   private readonly route = inject(ActivatedRoute);
   private readonly pageRoute = this.route.parent ?? this.route;
   private readonly router = inject(Router);
   private readonly portalMenu = inject(PortalMenuService);
   private readonly logout = inject(PortalLogoutService);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly portalContext = inject(PortalRouteContextService);
   private readonly param = toSignal(
      this.pageRoute.paramMap.pipe(map(params => params.get('pagePath') ?? '')),
      { initialValue: '' }
   );
   readonly pageId = computed(() => this.param());
   private readonly menuItems = toSignal(this.portalMenu.listVisible());
   private readonly currentUrl = toSignal(
      this.router.events.pipe(
         filter(event => event instanceof NavigationEnd),
         map(() => this.router.url)
      ),
      { initialValue: this.router.url }
   );
   readonly isMenuPage = computed(() => {
      const route = this.currentUrl().split('?')[0];
      return this.menuItems()?.some(item => item.route === route) ?? false;
   });
   readonly exitOnUnavailable = computed(() =>
      shouldExitUnavailablePage(
         !!this.portalContext.context()?.authenticationRequired,
         this.currentUrl()
      )
   );
   readonly menuStateResolved = computed(() => this.menuItems() !== undefined);

   async exitExpiredSession(): Promise<void> {
      await this.logout.run();
      await this.router.navigateByUrl(this.runtime.portalRoute('login'), {
         replaceUrl: true
      });
   }
}
