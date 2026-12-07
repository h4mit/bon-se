import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   signal
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { AdministrativeHistoryFilter } from '@bon3/control-contracts';
import { AdministrativeHistoryClient } from '@bon3/control-client';
import { LocalizationService, RuntimeConfigService } from '@bon3/core';

@Component({
   selector: 'mcp-audit-history',
   templateUrl: './history.html',
   styleUrl: './history.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class History {
   protected readonly i18n = inject(LocalizationService);
   private readonly client = inject(AdministrativeHistoryClient);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly filters = signal<AdministrativeHistoryFilter>({});
   private readonly cursors = signal<(string | undefined)[]>([undefined]);
   protected readonly hasPrevious = computed(() => this.cursors().length > 1);
   private readonly clock = computed(
      () =>
         new Intl.DateTimeFormat(
            this.runtime.config().locale === 'fa' ? 'fa-IR' : 'en',
            { dateStyle: 'medium', timeStyle: 'medium' }
         )
   );
   protected readonly page = rxResource({
      params: () => ({ ...this.filters(), before: this.cursors().at(-1) }),
      stream: ({ params }) => this.client.search(params)
   });

   protected search(event: SubmitEvent): void {
      event.preventDefault();
      const form = event.target as HTMLFormElement;
      const data = new FormData(form);
      const text = (name: string) => String(data.get(name) ?? '').trim();
      this.cursors.set([undefined]);
      this.filters.set({
         action: text('action'),
         actorId: text('actorId'),
         portalName: text('portalName'),
         targetId: text('targetId')
      });
   }

   protected previous(): void {
      if (this.hasPrevious()) this.cursors.update(items => items.slice(0, -1));
   }

   protected next(): void {
      const cursor = this.page.hasValue() ? this.page.value().next : undefined;
      if (cursor) this.cursors.update(items => [...items, cursor]);
   }

   protected when(at: string): string {
      return this.clock().format(new Date(at));
   }
}
