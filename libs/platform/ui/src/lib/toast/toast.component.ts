import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { LocalizationService, ToastService, TOAST_CONFIG } from '@bon3/core';

import { Bon3Alert } from '@bon3/design-system/angular/alert';

@Component({
   imports: [Bon3Alert],
   selector: 'lib-toast',
   standalone: true,
   templateUrl: './toast.component.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './toast.component.scss'
})
export class ToastComponent {
   readonly svc = inject(ToastService);
   readonly config = inject(TOAST_CONFIG);

   readonly i18n = inject(LocalizationService);
}
