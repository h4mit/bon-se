import {
   Component,
   computed,
   inject,
   OnInit,
   viewChildren,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import {
   FormField,
   form,
   maxLength,
   minLength,
   pattern,
   required,
   submit as submitForm
} from '@angular/forms/signals';
import type {
   AssignableControlUserRole,
   ControlUserItem
} from '@bon3/control-client';
import { LocalizationService } from '@bon3/core';
import { ControlUserStore } from './control-user-store';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { PasswordInput } from '../auth/components/password-input';
import { ControlUserList } from './control-user-list';
import { ControlUserReset } from './control-user-reset';

@Component({
   selector: 'mcp-control-users',
   imports: [ControlUserList, ControlUserReset, FormField, PasswordInput],
   providers: [ControlUserStore],
   templateUrl: './control-users.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './control-users.scss'
})
export class ControlUsers implements OnInit {
   readonly store = inject(ControlUserStore);
   private readonly passwordInputs = viewChildren(PasswordInput);
   private readonly auth = inject(ControlAuthService);
   private readonly i18n = inject(LocalizationService);
   readonly canManage = computed(() => this.auth.hasPermission('users.manage'));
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
   readonly activeCount = computed(
      () => this.store.users().filter(user => user.active).length
   );
   readonly pendingPasswordCount = computed(
      () => this.store.users().filter(user => user.mustChangePassword).length
   );

   ngOnInit(): void {
      void this.store.load();
   }

   text(key: string): string {
      return this.i18n.t(key);
   }

   async create(): Promise<void> {
      this.store.errorKey.set(null);
      this.store.successKey.set(null);
      await submitForm(this.createForm, async () => {
         const { phone, password, confirmation, role } = this.createModel();
         if (password !== confirmation) {
            this.store.errorKey.set('control.users.password_mismatch');
         } else if (await this.store.create({ phone, password, role })) {
            this.createForm().reset();
            this.createModel.set({
               phone: '',
               password: '',
               confirmation: '',
               role: 'viewer'
            });
            this.passwordInputs().forEach(input => input.mask());
         }
      });
   }

   openReset(user: ControlUserItem): void {
      this.store.errorKey.set(null);
      this.store.successKey.set(null);
      this.resetTarget.set(user);
   }
}
