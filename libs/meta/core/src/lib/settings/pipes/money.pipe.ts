import { inject, Pipe, PipeTransform } from '@angular/core';
import { LocalizationService } from '../../i18n/services/localization.service';
import { AppSettingsService } from '../services/app-settings.service';

@Pipe({
   name: 'money',
   standalone: true,
   pure: false
})
export class MoneyPipe implements PipeTransform {
   private readonly settings = inject(AppSettingsService);
   private readonly i18n = inject(LocalizationService);

   transform(value: number | null | undefined): string {
      if (value === null || value === undefined) return '';
      const s = this.settings.settings();
      const amount =
         s.currencyBase === 'toman' ? Math.round(value / 10) : value;
      const locale = s.locale === 'fa' ? 'fa-IR' : 'en-US';
      const unitKey =
         s.currencyBase === 'toman' ? 'currency.toman' : 'currency.irr';
      return `${new Intl.NumberFormat(locale).format(amount)} ${this.i18n.t(unitKey)}`;
   }
}
