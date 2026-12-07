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
import {
   ControlAuthError,
   ControlAuthService
} from '../auth/services/control-auth.service';
import { ControlPortalSelectionService } from '../services/control-portal-selection.service';
import {
   completedControlForm,
   controlLandingRoute
} from '../auth/utils/control-auth-navigation';

@Component({
   imports: [AuthFrame, Bon3Field, FormField],
   selector: 'mcp-login',
   templateUrl: './login.html',
   styleUrl: './login.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class Login {
   private readonly auth = inject(ControlAuthService);
   private readonly i18n = inject(LocalizationService);
   private readonly router = inject(Router);
   private readonly portalSelection = inject(ControlPortalSelectionService);

   readonly loading = signal(false);
   readonly submitted = signal(false);
   readonly passwordVisible = signal(false);
   readonly errorKey = signal<string | null>(null);
   readonly model = signal({ phone: '', password: '' });
   readonly loginForm = form(this.model, path => {
      required(path.phone);
      pattern(path.phone, CONTROL_MOBILE_PATTERN);
      required(path.password);
      minLength(path.password, 8);
   });
   readonly blocked = computed(
      () => this.loading() || this.loginForm().invalid()
   );

   text(key: string): string {
      return this.i18n.t(key);
   }

   togglePassword(): void {
      this.passwordVisible.update(visible => !visible);
   }

   fieldError(field: 'phone' | 'password'): string | null {
      const state = this.loginForm[field]();
      if (!state.invalid() || (!state.touched() && !this.submitted()))
         return null;
      if (!state.value()) return this.text('validation.required');
      return this.text(
         field === 'phone'
            ? 'control.users.phone_invalid'
            : 'control.login.password_error'
      );
   }

   async submit(): Promise<void> {
      this.submitted.set(true);
      this.errorKey.set(null);
      let destination: string | null = null;
      await submitForm(this.loginForm, async () => {
         this.loading.set(true);
         const { phone, password } = this.model();
         try {
            await this.auth.login(controlPhoneNumber(phone), password);
            destination = controlLandingRoute(
               this.auth.profile(),
               this.portalSelection.selectedPortalName()
            );
         } catch (error) {
            const current = this.model();
            if (current.phone === phone && current.password === password) {
               this.errorKey.set(
                  error instanceof ControlAuthError
                     ? error.i18nKey
                     : 'error.unexpected'
               );
            }
         } finally {
            this.loading.set(false);
         }
      });
      if (destination)
         await this.router.navigateByUrl(destination, completedControlForm);
   }
}
