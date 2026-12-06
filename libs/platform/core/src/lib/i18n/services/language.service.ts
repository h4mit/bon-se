import { computed, inject, Injectable } from '@angular/core';
import { AppSettingsService } from '../../settings/services/app-settings.service';
import type { SupportedLocale } from '../types/i18n-hub.types';

const DIRECTION_BY_LOCALE: Record<SupportedLocale, 'rtl' | 'ltr'> = {
   fa: 'rtl',
   en: 'ltr'
};

@Injectable({ providedIn: 'root' })
export class LanguageService {
   private readonly appSettings = inject(AppSettingsService);

   readonly locale = computed(() => this.appSettings.settings().locale);
   readonly direction = computed(() => DIRECTION_BY_LOCALE[this.locale()]);
   readonly requiresReload = this.appSettings.localeNeedsReload;

   setLocale(locale: SupportedLocale): void {
      this.appSettings.setLocale(locale);
   }
}
