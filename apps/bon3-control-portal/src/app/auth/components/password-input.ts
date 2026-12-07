import {
   afterNextRender,
   ChangeDetectionStrategy,
   Component,
   ElementRef,
   inject,
   signal,
   ViewEncapsulation
} from '@angular/core';
import { LocalizationService } from '@bon3/core';
import { Bon3Field } from '@bon3/design-system/angular/field';

@Component({
   selector: 'mcp-password-input',
   imports: [Bon3Field],
   templateUrl: './password-input.html',
   styleUrl: './password-input.scss',
   encapsulation: ViewEncapsulation.None,
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PasswordInput {
   protected readonly i18n = inject(LocalizationService);
   protected readonly field = signal<HTMLInputElement | null>(null);
   protected readonly visible = signal(false);

   constructor() {
      const host = inject<ElementRef<HTMLElement>>(ElementRef);
      afterNextRender(() => {
         const input = host.nativeElement.querySelector('input');
         if (input) {
            input.spellcheck = false;
            input.setAttribute('autocapitalize', 'none');
            input.setAttribute('autocorrect', 'off');
         }
         this.field.set(input);
      });
   }

   mask(): void {
      const field = this.field();
      if (field) field.type = 'password';
      this.visible.set(false);
   }

   protected toggle(): void {
      const input = this.field();
      if (input && !input.disabled) {
         const reveal = input.type === 'password';
         input.type = reveal ? 'text' : 'password';
         this.visible.set(reveal);
      }
   }
}
