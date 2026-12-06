import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
   LocalizationService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';

/** Shown when the backend forbids a page (`page_forbidden`, HTTP 403). */
@Component({
   selector: 'lib-page-forbidden',
   templateUrl: './page-forbidden.html',
   styleUrl: './page-forbidden.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageForbidden {
   private readonly i18n = inject(LocalizationService);
   private readonly router = inject(Router);
   readonly runtime = inject(RuntimeConfigService);

   text(key: string): string {
      return this.i18n.t(key);
   }

   goToDashboard(): void {
      void this.router.navigateByUrl(this.runtime.portalRoute('dashboard'));
   }
}
