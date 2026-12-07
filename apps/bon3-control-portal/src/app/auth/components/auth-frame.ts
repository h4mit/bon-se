import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input,
   LOCALE_ID,
   ViewEncapsulation
} from '@angular/core';
import { LocalizationService } from '@bon3/core';

@Component({
   selector: 'mcp-auth-frame',
   templateUrl: './auth-frame.html',
   styleUrls: ['./auth-frame.scss', './auth-form.scss'],
   encapsulation: ViewEncapsulation.None,
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuthFrame {
   readonly heading = input.required<string>();
   readonly description = input.required<string>();
   protected readonly wordmark = inject(LOCALE_ID).startsWith('en')
      ? '/logos/Bon3-Latin.svg'
      : '/logos/Bon3-Persian.svg';
   protected readonly i18n = inject(LocalizationService);
}
