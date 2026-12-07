import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { LocalizationService } from '@bon3/core';
import { PortalManagerFormService } from '../../services/portal-manager-form.service';

@Component({
   selector: 'mcp-portal-details',
   templateUrl: './portal-details.html',
   styleUrl: './portal-details.scss',
   imports: [ReactiveFormsModule],
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortalDetails {
   readonly i18n = inject(LocalizationService);
   readonly form = inject(PortalManagerFormService).form;
   readonly privatePortal = input.required<boolean>();
}
