import { completedControlForm } from '../auth/utils/control-auth-navigation';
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
   pattern,
   required,
   submit as submitForm
} from '@angular/forms/signals';
import { Bon3Field } from '@bon3/design-system/angular/field';
import { Router } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import {
   CONTROL_MOBILE_PATTERN,
   controlPhoneNumber
} from '../auth/utils/control-phone';
import { AuthFrame } from '../auth/components/auth-frame';
import { PasswordInput } from '../auth/components/password-input';
import {
   ControlAuthError,
   ControlAuthService
} from '../auth/services/control-auth.service';

@Component({
   selector: 'mcp-setup',
   imports: [AuthFrame, Bon3Field, FormField, PasswordInput],
   templateUrl: './setup.html',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class Setup {
   private readonly auth = inject(ControlAuthService);
   private readonly i18n = inject(LocalizationService);
   private readonly router = inject(Router);
   readonly loading = signal(false);
   readonly submitted = signal(false);
   readonly errorKey = signal<string | null>(null);
   readonly model = signal({ phone: '', password: '', confirmation: '' });
   readonly setupForm = form(this.model, path => {
      required(path.phone);
      pattern(path.phone, CONTROL_MOBILE_PATTERN);
      required(path.password);
      minLength(path.password, 8);
      maxLength(path.password, 128);
      required(path.confirmation);
      minLength(path.confirmation, 8);
      maxLength(path.confirmation, 128);
   });
   readonly blocked = computed(
      () =>
         this.loading() ||
         this.setupForm().invalid() ||
         this.model().password !== this.model().confirmation
   );

   text(key: string): string {
      return this.i18n.t(key);
   }

   fieldError(field: 'phone' | 'password' | 'confirmation'): string | null {
      const state = this.setupForm[field]();
      if (!state.touched() && !this.submitted()) return null;
      if (!state.value()) return this.text('validation.required');
      if (field === 'confirmation' && state.value() !== this.model().password) {
         return this.text('control.setup.mismatch');
      }
      if (!state.invalid()) return null;
      if (field === 'phone') return this.text('control.users.phone_invalid');
      if (state.value().length > 128) {
         return this.i18n.t('validation.maxlength', { requiredLength: 128 });
      }
      return this.text('control.login.password_error');
   }

   async submit(): Promise<void> {
      this.submitted.set(true);
      this.errorKey.set(null);
      await submitForm(this.setupForm, async () => {
         const { phone, password, confirmation } = this.model();
         if (password !== confirmation) {
            this.errorKey.set('control.setup.mismatch');
         } else {
            this.loading.set(true);
            try {
               await this.auth.setup(controlPhoneNumber(phone), password);
               await this.router.navigateByUrl(
                  '/change-password',
                  completedControlForm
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
   }
}
