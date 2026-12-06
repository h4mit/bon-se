import {
   EnvironmentProviders,
   effect,
   inject,
   makeEnvironmentProviders,
   provideEnvironmentInitializer
} from '@angular/core';

import { AppSettingsService, LocalizationService } from '@bon3/core';

declare global {
   interface Window {
      Bon3Widgets?: {
         widgets?: Record<string, string>;
         i18n?: Record<string, string>;
         locale?: string;
      };
   }
}

export function provideWidgetI18nBridge(): EnvironmentProviders {
   return makeEnvironmentProviders([
      provideEnvironmentInitializer(() => {
         const l10n = inject(LocalizationService);
         const settings = inject(AppSettingsService);
         effect(() => {
            if (settings.hydrated()) {
               window.Bon3Widgets ??= {};
               window.Bon3Widgets.i18n = l10n.getAllMessages();
               window.Bon3Widgets.locale = settings.settings().locale;
            }
         });
      })
   ]);
}
