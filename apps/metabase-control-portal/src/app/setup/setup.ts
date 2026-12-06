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
import { Router } from '@angular/router';
import { LocalizationService } from '@metabase-workspace/meta/core';
import {
   ControlAuthError,
   ControlAuthService
} from '../auth/services/control-auth.service';

@Component({
   selector: 'mcp-setup',
   imports: [FormField],
   templateUrl: './setup.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: '../login/login.scss'
})
export class Setup {
   private readonly auth = inject(ControlAuthService);
   private readonly i18n = inject(LocalizationService);
   private readonly router = inject(Router);
   readonly loading = signal(false);
   readonly errorKey = signal<string | null>(null);
   readonly model = signal({ phone: '', password: '', confirmation: '' });
   readonly setupForm = form(this.model, path => {
      required(path.phone);
      pattern(path.phone, /^09\d{9}$/);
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

   async submit(): Promise<void> {
      this.errorKey.set(null);
      await submitForm(this.setupForm, async () => {
         const { phone, password, confirmation } = this.model();
         if (password !== confirmation) {
            this.errorKey.set('control.setup.mismatch');
         } else {
            this.loading.set(true);
            try {
               await this.auth.setup(phone, password);
               await this.router.navigateByUrl('/change-password');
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
