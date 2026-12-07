import {
   Component,
   computed,
   inject,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import {
   FormField,
   form,
   maxLength,
   minLength,
   required,
   submit as submitForm
} from '@angular/forms/signals';
import { Bon3Field } from '@bon3/design-system/angular/field';
import { Router } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { AuthFrame } from '../auth/components/auth-frame';
import { PasswordInput } from '../auth/components/password-input';
import {
   ControlAuthError,
   ControlAuthService
} from '../auth/services/control-auth.service';
import {
   completedControlForm,
   controlLandingRoute
} from '../auth/utils/control-auth-navigation';
import { ControlPortalSelectionService } from '../services/control-portal-selection.service';

@Component({
   selector: 'mcp-change-password',
   imports: [AuthFrame, Bon3Field, FormField, PasswordInput],
   templateUrl: './change-password.html',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChangePassword {
   private readonly auth = inject(ControlAuthService);
   private readonly i18n = inject(LocalizationService);
   private readonly router = inject(Router);
   private readonly portalSelection = inject(ControlPortalSelectionService);
   readonly loading = signal(false);
   readonly submitted = signal(false);
   readonly errorKey = signal<string | null>(null);
   readonly model = signal({
      currentPassword: '',
      newPassword: '',
      confirmation: ''
   });
   readonly passwordForm = form(this.model, path => {
      required(path.currentPassword);
      minLength(path.currentPassword, 8);
      maxLength(path.currentPassword, 128);
      required(path.newPassword);
      minLength(path.newPassword, 12);
      maxLength(path.newPassword, 128);
      required(path.confirmation);
      minLength(path.confirmation, 12);
      maxLength(path.confirmation, 128);
   });
   readonly blocked = computed(
      () =>
         this.loading() ||
         this.passwordForm().invalid() ||
         this.model().newPassword !== this.model().confirmation
   );

   text(key: string): string {
      return this.i18n.t(key);
   }

   fieldError(
      field: 'currentPassword' | 'newPassword' | 'confirmation'
   ): string | null {
      const state = this.passwordForm[field]();
      if (!state.touched() && !this.submitted()) return null;
      if (!state.value()) return this.text('validation.required');
      if (
         field === 'confirmation' &&
         state.value() !== this.model().newPassword
      ) {
         return this.text('control.password.mismatch');
      }
      if (!state.invalid()) return null;
      if (field !== 'currentPassword')
         return this.text('control.users.password_invalid');
      if (state.value().length > 128) {
         return this.i18n.t('validation.maxlength', { requiredLength: 128 });
      }
      return this.text('control.login.password_error');
   }

   async submit(): Promise<void> {
      this.submitted.set(true);
      this.errorKey.set(null);
      let destination: string | null = null;
      await submitForm(this.passwordForm, async () => {
         if (this.model().newPassword !== this.model().confirmation) {
            this.errorKey.set('control.password.mismatch');
         } else {
            this.loading.set(true);
            try {
               await this.auth.changePassword(
                  this.model().currentPassword,
                  this.model().newPassword
               );
               destination = controlLandingRoute(
                  this.auth.profile(),
                  this.portalSelection.selectedPortalName()
               );
            } catch (error) {
               this.errorKey.set(
                  error instanceof ControlAuthError
                     ? error.i18nKey
                     : 'error.unexpected'
               );
            } finally {
               this.loading.set(false);
            }
         }
      });
      if (destination)
         await this.router.navigateByUrl(destination, completedControlForm);
   }

   async logout(): Promise<void> {
      await this.auth.logout();
      await this.router.navigateByUrl('/login');
   }
}
