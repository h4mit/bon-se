import {
   EnvironmentProviders,
   effect,
   inject,
   makeEnvironmentProviders,
   provideEnvironmentInitializer
} from '@angular/core';

import {
   AppSettingsService,
   LocalizationService
} from '@metabase-workspace/meta/core';

declare global {
   interface Window {
      MetaBaseWidgets?: {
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
               window.MetaBaseWidgets ??= {};
               window.MetaBaseWidgets.i18n = l10n.getAllMessages();
               window.MetaBaseWidgets.locale = settings.settings().locale;
            }
         });
      })
   ]);
}
