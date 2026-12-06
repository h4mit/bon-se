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
   ControlAuthError,
   ControlAuthService
} from '../auth/services/control-auth.service';
import { ControlPortalSelectionService } from '../services/control-portal-selection.service';
import { controlLandingRoute } from '../auth/utils/control-auth-navigation';

@Component({
   imports: [FormField, Bon3Field],
   selector: 'mcp-login',
   templateUrl: './login.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './login.scss'
})
export class Login {
   private readonly auth = inject(ControlAuthService);
   private readonly i18n = inject(LocalizationService);
   private readonly router = inject(Router);
   private readonly portalSelection = inject(ControlPortalSelectionService);

   readonly loading = signal(false);
   readonly submitted = signal(false);
   readonly errorKey = signal<string | null>(null);
   readonly model = signal({ phone: '', password: '' });
   readonly loginForm = form(this.model, path => {
      required(path.phone);
      pattern(path.phone, /^09\d{9}$/);
      required(path.password);
      minLength(path.password, 8);
   });
   readonly blocked = computed(
      () => this.loading() || this.loginForm().invalid()
   );

   text(key: string): string {
      return this.i18n.t(key);
   }

   fieldInvalid(field: 'phone' | 'password'): boolean {
      const state = this.loginForm[field]();
      return state.invalid() && (state.touched() || this.submitted());
   }

   async submit(): Promise<void> {
      this.submitted.set(true);
      this.errorKey.set(null);
      let destination: string | null = null;
      await submitForm(this.loginForm, async () => {
         this.loading.set(true);
         try {
            const { phone, password } = this.model();
            await this.auth.login(phone, password);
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
      });
      if (destination) await this.router.navigateByUrl(destination);
   }
}
