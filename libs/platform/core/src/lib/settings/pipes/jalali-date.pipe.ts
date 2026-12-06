import type { JalaliDateStyle } from '../types/jalali-date.pipe.types';
import { inject, Pipe, type PipeTransform } from '@angular/core';
import { LanguageService } from '../../i18n/services/language.service';

const OPTIONS: Record<JalaliDateStyle, Intl.DateTimeFormatOptions> = {
   short: { year: 'numeric', month: '2-digit', day: '2-digit' },
   medium: { year: 'numeric', month: 'short', day: 'numeric' },
   long: { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }
};

@Pipe({
   name: 'jalaliDate',
   standalone: true,
   pure: false
})
export class JalaliDatePipe implements PipeTransform {
   private readonly language = inject(LanguageService);

   transform(
      value: Date | string | number | null | undefined,
      style: JalaliDateStyle = 'medium'
   ): string {
      if (value === null || value === undefined || value === '') return '';
      const date = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(date.getTime())) return '';

      const locale =
         this.language.locale() === 'fa'
            ? 'fa-IR-u-ca-persian'
            : 'en-US-u-ca-gregory';
      return new Intl.DateTimeFormat(locale, OPTIONS[style]).format(date);
   }
}
