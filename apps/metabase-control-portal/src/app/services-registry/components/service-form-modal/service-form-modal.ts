import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input,
   output
} from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';

@Component({
   selector: 'mcp-service-form-modal',
   imports: [BackdropClickDirective, ReactiveFormsModule],
   templateUrl: './service-form-modal.html',
   styleUrl: './service-form-modal.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class ServiceFormModal {
   private readonly i18n = inject(LocalizationService);

   readonly open = input.required<boolean>();
   readonly form = input.required<FormGroup>();
   readonly saving = input<boolean>(false);
   /** Already-localized message of the last failed save. */
   readonly errorText = input<string | null>(null);
   readonly isEditing = input<boolean>(false);

   readonly closed = output<void>();
   readonly submitted = output<void>();
   readonly resetClicked = output<void>();

   text(key: string): string {
      return this.i18n.t(key);
   }

   onClose(): void {
      this.closed.emit();
   }

   onSubmit(): void {
      this.submitted.emit();
   }

   onReset(): void {
      this.resetClicked.emit();
   }
}
