import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input
} from '@angular/core';
import { LocalizationService } from '@metabase-workspace/meta/core';

/** A safe, user-facing boundary for remote widget failures. */
@Component({
   selector: 'lib-widget-unavailable',
   templateUrl: './widget-unavailable.html',
   styleUrl: './widget-unavailable.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class WidgetUnavailable {
   private readonly i18n = inject(LocalizationService);
   readonly bordered = input(true);

   text(): string {
      return this.i18n.t('layout.widget.unavailable');
   }
}
