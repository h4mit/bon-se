import {
   ChangeDetectionStrategy,
   Component,
   computed,
   input,
   resource,
   signal,
   ViewEncapsulation
} from '@angular/core';
import type { BankHost } from './types/bank.types';

@Component({
   selector: 'b3w-bank-accounts-view',
   templateUrl: './accounts.html',
   styleUrl: './accounts.css',
   encapsulation: ViewEncapsulation.ShadowDom,
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class BankAccounts {
   readonly widgetContext = input<{ locale?: string } | null>(null);
   readonly widgetHost = input<BankHost | null>(null);
   protected readonly english = computed(
      () => this.widgetContext()?.locale?.startsWith('en') === true
   );
   protected readonly hidden = signal(false);
   protected readonly selected = signal('');
   protected readonly data = resource({
      params: () => this.widgetHost() ?? undefined,
      loader: ({ params: host }) =>
         host.request({
            serviceKey: 'bon3-bank-demo',
            version: '1',
            path: '/accounts',
            method: 'GET'
         })
   });
   protected readonly accounts = computed(() =>
      this.data.hasValue() ? this.data.value().accounts : []
   );
   protected readonly active = computed(() =>
      this.accounts().find(item => item.id === this.selected())
   );
   protected readonly balance = computed(() => {
      const amount =
         this.active()?.balance ??
         this.accounts().reduce((sum, item) => sum + item.balance, 0);
      return new Intl.NumberFormat(this.english() ? 'en' : 'fa-IR').format(
         amount
      );
   });

   protected t(fa: string, en: string): string {
      return this.english() ? en : fa;
   }
}
