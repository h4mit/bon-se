import { inject, Pipe, type PipeTransform } from '@angular/core';
import { LocalizationService } from '../services/localization.service';

@Pipe({
   name: 'translate',
   standalone: true,
   pure: false
})
export class TranslatePipe implements PipeTransform {
   private readonly localization = inject(LocalizationService);

   transform(key: string, params?: Record<string, string | number>): string {
      return this.localization.t(key, params);
   }
}
