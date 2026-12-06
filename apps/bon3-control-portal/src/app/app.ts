import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { DesktopLockDirective } from './directives/desktop-lock.directive';
import { GlobalProgressBar } from '@bon3/ui/lib/loading/global-progress-bar';

@Component({
   imports: [RouterOutlet, GlobalProgressBar, DesktopLockDirective],
   selector: 'mcp-root',
   templateUrl: './app.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './app.scss'
})
export class App {
   private readonly i18n = inject(LocalizationService);

   text(key: string): string {
      return this.i18n.t(key);
   }
}
