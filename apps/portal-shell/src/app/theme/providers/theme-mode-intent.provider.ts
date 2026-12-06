import { inject, Injector, Provider } from '@angular/core';
import {
   AppSettingsService,
   INTENT_HANDLERS,
   IntentHandler,
   ThemeMode
} from '@metabase-workspace/meta/core';
import {
   WIDGET_THEME_ACTIONS,
   WidgetThemeModeSetResponse
} from '@metabase-workspace/meta/widget-contracts';

const THEME_MODES: readonly ThemeMode[] = ['light', 'dark', 'system'];

/** Light/dark/system is a device preference: it stays in local settings. */
export function provideThemeModeIntent(): Provider {
   return {
      provide: INTENT_HANDLERS,
      multi: true,
      useFactory: (): IntentHandler => {
         const injector = inject(Injector);
         return {
            action: WIDGET_THEME_ACTIONS.setMode,
            handle: (payload): WidgetThemeModeSetResponse => {
               const mode = themeMode(payload);
               injector.get(AppSettingsService).setThemeMode(mode);
               return { mode };
            }
         };
      }
   };
}

function themeMode(payload: unknown): ThemeMode {
   const mode =
      payload && typeof payload === 'object' && 'mode' in payload
         ? payload.mode
         : undefined;
   const supported = THEME_MODES.find(item => item === mode);
   if (!supported) throw new Error('invalid_portal_theme_mode');
   return supported;
}
