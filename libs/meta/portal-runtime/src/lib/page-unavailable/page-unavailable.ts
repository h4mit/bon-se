import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input,
   output
} from '@angular/core';
import { LocalizationService } from '@metabase-workspace/meta/core';

/**
 * Shown instead of a page that did not load or has no content: an
 * illustration, a localized explanation and a retry action. The page owns
 * the request; this only reports that the user asked to retry.
 */
@Component({
   selector: 'lib-page-unavailable',
   templateUrl: './page-unavailable.html',
   styleUrl: './page-unavailable.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageUnavailable {
   private readonly i18n = inject(LocalizationService);
   /** A retry is in flight; the action is disabled meanwhile. */
   readonly loading = input(false);
   readonly retry = output<void>();

   text(key: string): string {
      return this.i18n.t(key);
   }
}
