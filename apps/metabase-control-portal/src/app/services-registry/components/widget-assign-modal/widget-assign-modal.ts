import type { AvailableWidgetItem } from '../../types/widget-assign-modal.types';
import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input,
   linkedSignal,
   output,
   signal
} from '@angular/core';
import type { AdminService } from '@metabase-workspace/control/contracts';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';

@Component({
   selector: 'mcp-widget-assign-modal',
   imports: [BackdropClickDirective],
   templateUrl: './widget-assign-modal.html',
   styleUrl: './widget-assign-modal.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class WidgetAssignModal {
   private readonly i18n = inject(LocalizationService);

   readonly open = input.required<boolean>();
   readonly item = input<AdminService | null>(null);
   readonly availableWidgets = input.required<AvailableWidgetItem[]>();
   readonly loadingWidgets = input<boolean>(false);
   readonly saving = input<boolean>(false);

   readonly closed = output<void>();
   readonly saved = output<string[]>();

   readonly searchQuery = signal('');

   readonly filteredWidgets = computed(() => {
      const q = this.searchQuery().trim().toLowerCase();
      if (!q) return this.availableWidgets();
      return this.availableWidgets().filter(w =>
         `${w.widgetId} ${w.displayName} ${w.version ?? ''}`
            .toLowerCase()
            .includes(q)
      );
   });

   readonly selectedWidgetIds = linkedSignal(() => [
      ...(this.item()?.ownerWidgetIds ?? [])
   ]);

   text(key: string): string {
      return this.i18n.t(key);
   }

   setSearchQuery(query: string): void {
      this.searchQuery.set(query);
   }

   toggleWidgetSelection(widgetId: string, checked: boolean): void {
      const current = this.selectedWidgetIds();
      if (checked) {
         if (!current.includes(widgetId)) {
            this.selectedWidgetIds.set([...current, widgetId]);
         }
      } else {
         this.selectedWidgetIds.set(current.filter(id => id !== widgetId));
      }
   }

   onClose(): void {
      this.searchQuery.set('');
      this.closed.emit();
   }

   onSave(): void {
      this.searchQuery.set('');
      this.saved.emit(this.selectedWidgetIds());
   }
}
