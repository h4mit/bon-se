import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input,
   output,
   signal
} from '@angular/core';
import {
   FormField,
   form,
   minLength,
   maxLength,
   required,
   submit as submitForm
} from '@angular/forms/signals';
import type { ControlUserItem } from '@bon3/control-client';
import { LocalizationService } from '@bon3/core';
import { BackdropClickDirective } from '@bon3/ui';
import { ControlUserStore } from './control-user-store';
import { PasswordInput } from '../auth/components/password-input';

@Component({
   selector: 'mcp-control-user-reset',
   imports: [BackdropClickDirective, FormField, PasswordInput],
   templateUrl: './control-user-reset.html',
   styleUrl: './control-user-reset.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class ControlUserReset {
   private readonly i18n = inject(LocalizationService);
   readonly user = input.required<ControlUserItem>();
   readonly store = inject(ControlUserStore);
   readonly closed = output<void>();
   readonly resetModel = signal({ password: '' });
   readonly resetForm = form(this.resetModel, path => {
      required(path.password);
      minLength(path.password, 12);
      maxLength(path.password, 128);
   });

   text(key: string): string {
      return this.i18n.t(key);
   }

   async resetPassword(): Promise<void> {
      await submitForm(this.resetForm, async () => {
         if (
            await this.store.resetPassword(
               this.user(),
               this.resetModel().password
            )
         )
            this.closed.emit();
      });
   }
}
