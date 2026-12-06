import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input,
   output,
   signal,
   effect,
   untracked
} from '@angular/core';
import { LocalizationService } from '@metabase-workspace/meta/core';
import type { PageItem } from '../../types/service-category.types';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';

@Component({
   selector: 'mcp-page-assign-modal',
   imports: [BackdropClickDirective],
   templateUrl: './page-assign-modal.html',
   styleUrl: './page-assign-modal.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageAssignModalComponent {
   private readonly i18n = inject(LocalizationService);

   readonly open = input.required<boolean>();
   readonly categoryName = input<string | null>(null);
   readonly availablePages = input.required<PageItem[]>();
   readonly preSelectedPaths = input<string[]>([]);

   readonly closed = output<void>();
   readonly saved = output<string[]>();

   readonly searchQuery = signal('');

   readonly filteredPages = computed(() => {
      const q = this.searchQuery().trim().toLowerCase();
      if (!q) return this.availablePages();
      return this.availablePages().filter(p => {
         const searchStr =
            `${p.path} ${p.pageName} ${p.labelFa || ''} ${p.labelEn || ''}`.toLowerCase();
         return searchStr.includes(q);
      });
   });

   readonly selectedPaths = signal<string[]>([]);

   constructor() {
      effect(() => {
         if (this.open()) {
            this.selectedPaths.set([...untracked(this.preSelectedPaths)]);
         }
      });
   }

   text(key: string): string {
      return this.i18n.t(key);
   }

   setSearchQuery(query: string): void {
      this.searchQuery.set(query);
   }

   togglePageSelection(path: string, checked: boolean): void {
      const current = this.selectedPaths();
      if (checked) {
         if (!current.includes(path)) {
            this.selectedPaths.set([...current, path]);
         }
      } else {
         this.selectedPaths.set(current.filter(p => p !== path));
      }
   }

   onClose(): void {
      this.searchQuery.set('');
      this.closed.emit();
   }

   onSave(): void {
      this.searchQuery.set('');
      this.saved.emit(this.selectedPaths());
   }
}
