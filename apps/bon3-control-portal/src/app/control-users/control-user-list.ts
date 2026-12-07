import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input,
   output,
   signal
} from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import type { ControlUserItem } from '@bon3/control-client';
import { ControlUserStore } from './control-user-store';
import { LocalizationService } from '@bon3/core';

@Component({
   selector: 'mcp-control-user-list',
   changeDetection: ChangeDetectionStrategy.OnPush,
   imports: [FormField],
   templateUrl: './control-user-list.html',
   styleUrl: './control-user-list.scss'
})
export class ControlUserList {
   private readonly i18n = inject(LocalizationService);
   readonly store = inject(ControlUserStore);
   readonly canManage = input.required<boolean>();
   readonly resetRequested = output<ControlUserItem>();
   readonly filterModel = signal({ query: '', role: 'all', status: 'all' });
   readonly filterForm = form(this.filterModel);
   readonly filteredUsers = computed(() => {
      const { query, role, status } = this.filterModel();
      const normalizedQuery = query.replace(/\s+/g, '').toLowerCase();
      return this.store.users().filter(user => {
         const matchesQuery =
            !normalizedQuery ||
            user.phone.toLowerCase().includes(normalizedQuery);
         const matchesRole = role === 'all' || user.role === role;
         const matchesStatus =
            status === 'all' ||
            (status === 'active' ? user.active : !user.active);
         return matchesQuery && matchesRole && matchesStatus;
      });
   });

   text(key: string): string {
      return this.i18n.t(key);
   }

   roleLabel(role: ControlUserItem['role']): string {
      return this.text(`admin.login.role.${role}`);
   }

   formatDate(value?: string): string {
      if (!value) return this.text('control.users.never');
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return this.text('control.users.never');
      const locale =
         typeof document !== 'undefined' &&
         document.documentElement.lang === 'en'
            ? 'en-GB'
            : 'fa-IR';
      return new Intl.DateTimeFormat(locale, {
         dateStyle: 'medium',
         timeStyle: 'short'
      }).format(date);
   }
}
