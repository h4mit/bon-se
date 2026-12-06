import {
   Component,
   DestroyRef,
   inject,
   ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
   NavigationCancel,
   NavigationEnd,
   NavigationError,
   NavigationSkipped,
   NavigationStart,
   Router
} from '@angular/router';
import { GlobalLoadingService } from '@metabase-workspace/meta/core';

/** Thin top-of-page progress bar driven by HTTP requests and navigation. */
@Component({
   selector: 'lib-global-progress-bar',
   templateUrl: './global-progress-bar.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './global-progress-bar.scss'
})
export class GlobalProgressBar {
   readonly loading = inject(GlobalLoadingService);
   private navigationTask: string | null = null;

   constructor() {
      const router = inject(Router);
      inject(DestroyRef).onDestroy(() => this.endNavigation());
      router.events.pipe(takeUntilDestroyed()).subscribe(event => {
         if (event instanceof NavigationStart) {
            this.endNavigation();
            this.navigationTask = this.loading.begin();
         } else if (
            event instanceof NavigationEnd ||
            event instanceof NavigationCancel ||
            event instanceof NavigationError ||
            event instanceof NavigationSkipped
         ) {
            this.endNavigation();
         }
      });
   }

   private endNavigation(): void {
      if (this.navigationTask) {
         this.loading.end(this.navigationTask);
         this.navigationTask = null;
      }
   }
}
