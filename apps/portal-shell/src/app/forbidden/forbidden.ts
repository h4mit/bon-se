import { Location } from '@angular/common';
import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject
} from '@angular/core';
import { Router } from '@angular/router';
import {
   LocalizationService,
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { goBackOrHome } from '../utils/navigate-back';
import { NavigationHistory } from '../services/navigation-history.service';

@Component({
   selector: 'mb-forbidden',
   imports: [],
   templateUrl: './forbidden.html',
   styleUrl: './forbidden.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class Forbidden {
   private readonly location = inject(Location);
   private readonly router = inject(Router);
   private readonly history = inject(NavigationHistory);
   private readonly routeContext = inject(PortalRouteContextService);
   readonly runtime = inject(RuntimeConfigService);
   private readonly i18n = inject(LocalizationService);

   readonly code = computed(() => this.routeContext.accessError()?.code);
   readonly message = computed(() => {
      const message = this.routeContext.accessError()?.message;
      if (message)
         return this.runtime.config().locale === 'en' ? message.en : message.fa;
      return this.i18n.t('error.http.403');
   });
   readonly detail = computed(() =>
      this.runtime.config().locale === 'en'
         ? 'This portal is unavailable for your current channel or access state.'
         : 'دسترسی این پورتال برای کانال یا وضعیت فعلی شما مجاز نیست.'
   );
   readonly backLabel = computed(() =>
      this.runtime.config().locale === 'en' ? 'Back' : 'بازگشت'
   );

   goBack(): void {
      goBackOrHome(
         this.location,
         this.router,
         this.history,
         this.runtime.portalRoute('dashboard')
      );
   }
}
