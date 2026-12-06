import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input,
   output,
   signal
} from '@angular/core';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';
import { WidgetRelease } from '../../types/page-layout-builder.types';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';
import { filterWidgets } from '../../utils/page-layout-builder.search';
import {
   widgetReleaseSummary,
   widgetStatusKey
} from '../../utils/page-layout-builder.logic';

@Component({
   selector: 'mcp-page-layout-widget-picker',
   imports: [BackdropClickDirective],
   templateUrl: './page-layout-widget-picker.html',
   styleUrl: '../../styles/page-layout-builder.modal.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageLayoutWidgetPicker {
   readonly store = inject(PageLayoutBuilderStore);
   readonly widgets = input.required<WidgetRelease[]>();
   readonly selected = output<string>();
   readonly closed = output<void>();
   private readonly query = signal('');
   readonly searchQuery = this.query.asReadonly();
   readonly filteredWidgets = computed(() =>
      filterWidgets(this.widgets(), this.query())
   );
   readonly widgetReleaseSummary = widgetReleaseSummary;
   readonly widgetStatusKey = widgetStatusKey;

   setQuery(event: Event): void {
      this.query.set((event.target as HTMLInputElement).value);
   }
}
