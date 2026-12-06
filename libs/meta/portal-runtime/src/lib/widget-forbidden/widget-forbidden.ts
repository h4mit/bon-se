import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input
} from '@angular/core';
import { LocalizationService } from '@metabase-workspace/meta/core';

/**
 * Shown in place of a widget the viewer has no permission for. The backend
 * sends no widget or release for such a slot, so nothing is loaded.
 */
@Component({
   selector: 'lib-widget-forbidden',
   templateUrl: './widget-forbidden.html',
   styleUrl: './widget-forbidden.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class WidgetForbidden {
   private readonly i18n = inject(LocalizationService);
   readonly bordered = input(true);

   text(): string {
      return this.i18n.t('layout.widget.forbidden');
   }
}
