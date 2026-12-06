import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   signal
} from '@angular/core';
import { Router } from '@angular/router';
import {
   LocalizationService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';

@Component({
   selector: 'lib-session-unavailable',
   templateUrl: './session-unavailable.html',
   styleUrl: './session-unavailable.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class SessionUnavailable {
   private readonly router = inject(Router);
   private readonly i18n = inject(LocalizationService);
   readonly runtime = inject(RuntimeConfigService);
   private readonly retryingState = signal(false);
   readonly retrying = this.retryingState.asReadonly();
   readonly title = computed(() =>
      this.i18n.t('auth.session-unavailable.title')
   );
   readonly description = computed(() =>
      this.i18n.t('auth.session-unavailable.description')
   );
   readonly retryLabel = computed(() =>
      this.i18n.t('auth.session-unavailable.retry')
   );
   readonly loadingLabel = computed(() => this.i18n.t('loading.fetch_data'));

   async retry(): Promise<void> {
      if (!this.retryingState()) {
         this.retryingState.set(true);
         try {
            await this.router.navigateByUrl(
               this.runtime.portalRoute('dashboard'),
               { replaceUrl: true }
            );
         } catch {
            // Keep the recovery screen available if navigation itself fails.
         } finally {
            this.retryingState.set(false);
         }
      }
   }
}
