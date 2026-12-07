import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { LocalizationService } from '@bon3/core';
import { OMNI_CHANNELS, PORTAL_LANGUAGE_CODES } from '@bon3/control-contracts';
import { PortalManagerFormService } from '../../services/portal-manager-form.service';

@Component({
   selector: 'mcp-portal-delivery',
   imports: [ReactiveFormsModule],
   templateUrl: './portal-delivery.html',
   styleUrl: './portal-delivery.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortalDelivery {
   readonly i18n = inject(LocalizationService);
   readonly form = inject(PortalManagerFormService).form;
   readonly channels = OMNI_CHANNELS;
   readonly languages = PORTAL_LANGUAGE_CODES;
   readonly types = ['retail', 'business', 'family', 'private', 'partner'];
   readonly statuses = ['active', 'paused', 'archived'];

   toggle(
      key: 'channels' | 'supportedLanguages',
      value: string,
      checked: boolean
   ): void {
      const field = this.form.controls[key];
      field.setValue(
         checked
            ? [...new Set([...field.value, value])]
            : field.value.filter(item => item !== value)
      );
      field.markAsDirty();
   }

   addDomain(input: HTMLInputElement): void {
      const domain = input.value.trim().toLowerCase();
      const field = this.form.controls.domains;
      if (domain && !field.value.includes(domain)) {
         field.setValue([...field.value, domain]);
         field.markAsDirty();
      }
      input.value = '';
   }

   removeDomain(domain: string): void {
      const field = this.form.controls.domains;
      field.setValue(field.value.filter(item => item !== domain));
      field.markAsDirty();
   }
}
