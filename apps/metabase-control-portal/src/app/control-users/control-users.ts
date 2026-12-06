import {
   Component,
   computed,
   inject,
   OnInit,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
   FormField,
   form,
   maxLength,
   minLength,
   pattern,
   required,
   submit as submitForm
} from '@angular/forms/signals';
import {
   AdminControlService,
   AssignableControlUserRole,
   ControlUserItem
} from '@metabase-workspace/control/client';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';

@Component({
   selector: 'mcp-control-users',
   imports: [BackdropClickDirective, FormField],
   templateUrl: './control-users.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './control-users.scss'
})
export class ControlUsers implements OnInit {
   private readonly api = inject(AdminControlService);
   private readonly auth = inject(ControlAuthService);
   private readonly i18n = inject(LocalizationService);
   readonly users = signal<ControlUserItem[]>([]);
   readonly loading = signal(false);
   readonly saving = signal(false);
   readonly busyUserId = signal<string | null>(null);
   readonly errorKey = signal<string | null>(null);
   readonly successKey = signal<string | null>(null);
   readonly canManage = computed(() => this.auth.hasPermission('users.manage'));
   readonly filterModel = signal({ query: '', role: 'all', status: 'all' });
   readonly filterForm = form(this.filterModel);
   readonly createModel = signal({
      phone: '',
      password: '',
      confirmation: '',
      role: 'viewer' as AssignableControlUserRole
   });
   readonly createForm = form(this.createModel, path => {
      required(path.phone);
      pattern(path.phone, /^09\d{9}$/);
      required(path.password);
      minLength(path.password, 12);
      maxLength(path.password, 128);
      required(path.confirmation);
      minLength(path.confirmation, 12);
      maxLength(path.confirmation, 128);
      required(path.role);
   });
   readonly resetTarget = signal<ControlUserItem | null>(null);
   readonly resetModel = signal({ password: '' });
   readonly resetForm = form(this.resetModel, path => {
      required(path.password);
      minLength(path.password, 12);
      maxLength(path.password, 128);
   });
   readonly filteredUsers = computed(() => {
      const { query, role, status } = this.filterModel();
      const normalizedQuery = query.replace(/\s+/g, '').toLowerCase();
      return this.users().filter(user => {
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
   readonly activeCount = computed(
      () => this.users().filter(user => user.active).length
   );
   readonly pendingPasswordCount = computed(
      () => this.users().filter(user => user.mustChangePassword).length
   );

   ngOnInit(): void {
      void this.load();
   }

   text(key: string): string {
      return this.i18n.t(key);
   }

   async load(): Promise<void> {
      this.loading.set(true);
      this.errorKey.set(null);
      try {
         this.users.set(await firstValueFrom(this.api.listControlUsers()));
      } catch {
         this.errorKey.set('control.users.load_error');
      } finally {
         this.loading.set(false);
      }
   }

   async create(): Promise<void> {
      this.errorKey.set(null);
      this.successKey.set(null);
      await submitForm(this.createForm, async () => {
         const { phone, password, confirmation, role } = this.createModel();
         if (password !== confirmation) {
            this.errorKey.set('control.users.password_mismatch');
         } else {
            this.saving.set(true);
            try {
               const created = await firstValueFrom(
                  this.api.createControlUser({ phone, password, role })
               );
               this.users.update(items => [...items, created]);
               this.createForm().reset();
               this.createModel.set({
                  phone: '',
                  password: '',
                  confirmation: '',
                  role: 'viewer'
               });
               this.successKey.set('control.users.create_success');
            } catch (error) {
               this.errorKey.set(this.resolveErrorKey(error));
            } finally {
               this.saving.set(false);
            }
         }
      });
   }

   async setRole(
      user: ControlUserItem,
      role: AssignableControlUserRole
   ): Promise<void> {
      await this.update(user, { role });
   }

   async toggleActive(user: ControlUserItem): Promise<void> {
      await this.update(user, { active: !user.active });
   }

   openReset(user: ControlUserItem): void {
      this.errorKey.set(null);
      this.successKey.set(null);
      this.resetTarget.set(user);
      this.resetModel.set({ password: '' });
   }

   closeReset(): void {
      this.resetTarget.set(null);
      this.resetModel.set({ password: '' });
   }

   async resetPassword(): Promise<void> {
      const user = this.resetTarget();
      if (user) {
         await submitForm(this.resetForm, async () => {
            this.saving.set(true);
            this.busyUserId.set(user.id);
            this.errorKey.set(null);
            this.successKey.set(null);
            try {
               await firstValueFrom(
                  this.api.resetControlUserPassword(
                     user.id,
                     this.resetModel().password
                  )
               );
               this.closeReset();
               this.users.update(items =>
                  items.map(item =>
                     item.id === user.id
                        ? { ...item, mustChangePassword: true }
                        : item
                  )
               );
               this.successKey.set('control.users.password_reset_success');
            } catch (error) {
               this.errorKey.set(this.resolveErrorKey(error));
            } finally {
               this.saving.set(false);
               this.busyUserId.set(null);
            }
         });
      }
   }

   private async update(
      user: ControlUserItem,
      payload: { role?: AssignableControlUserRole; active?: boolean }
   ): Promise<void> {
      this.saving.set(true);
      this.busyUserId.set(user.id);
      this.errorKey.set(null);
      this.successKey.set(null);
      try {
         const updated = await firstValueFrom(
            this.api.updateControlUser(user.id, payload)
         );
         this.users.update(items =>
            items.map(item => (item.id === updated.id ? updated : item))
         );
         this.successKey.set('control.users.update_success');
      } catch (error) {
         this.errorKey.set(this.resolveErrorKey(error));
      } finally {
         this.saving.set(false);
         this.busyUserId.set(null);
      }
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

   private resolveErrorKey(error: unknown): string {
      if (!(error instanceof HttpErrorResponse))
         return 'control.users.save_error';
      const payload = error.error as
         { code?: string; error?: { code?: string } } | undefined;
      const code = payload?.code ?? payload?.error?.code;
      if (code === 'control_user_exists') return 'control.users.exists';
      if (error.status === 403) return 'control.users.forbidden';
      return 'control.users.save_error';
   }
}
