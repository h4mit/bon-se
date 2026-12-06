import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
   LocalizationService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';

@Component({
   selector: 'lib-kyc-required',
   templateUrl: './kyc-required.html',
   styleUrl: './kyc-required.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class KycRequired {
   private readonly auth = inject(PortalAuthService);
   private readonly i18n = inject(LocalizationService);
   private readonly router = inject(Router);
   private readonly levelForbidden =
      inject(ActivatedRoute).snapshot.data['kycAccess'] === 'level-forbidden';
   readonly runtime = inject(RuntimeConfigService);

   readonly currentStage = computed(() => {
      switch (this.auth.profile()?.kyc_level) {
         case 'registered':
            return this.i18n.t('kyc.required.stage.registered');
         case 'verified':
            return this.i18n.t('kyc.required.stage.verified');
         default:
            return this.i18n.t('kyc.required.stage.not-started');
      }
   });

   readonly title = computed(() =>
      this.i18n.t(
         this.levelForbidden ? 'kyc.forbidden.title' : 'kyc.required.title'
      )
   );
   readonly description = computed(() =>
      this.i18n.t(
         this.levelForbidden
            ? 'kyc.forbidden.description'
            : 'kyc.required.description'
      )
   );
   readonly currentStageLabel = computed(() =>
      this.i18n.t('kyc.required.current-stage')
   );
   readonly backLabel = computed(() => this.i18n.t('kyc.required.back'));

   goToDashboard(): void {
      void this.router.navigateByUrl(this.runtime.portalRoute('dashboard'));
   }
}
