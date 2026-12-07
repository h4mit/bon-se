import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input,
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
   protected readonly i18n = inject(LocalizationService);
}
