import { inject, Injector, Provider } from '@angular/core';
import {
   INTENT_HANDLERS,
   IntentHandler,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import {
   WIDGET_THEME_ACTIONS,
   WidgetThemeSetRequest,
   WidgetThemeSetResponse
} from '@metabase-workspace/meta/widget-contracts';
import { PortalThemePreferenceService } from '../services/portal-theme-preference.service';

export function provideThemeIntent(): Provider {
   return {
      provide: INTENT_HANDLERS,
      multi: true,
      useFactory: (): IntentHandler => {
         const injector = inject(Injector);
         return {
            action: WIDGET_THEME_ACTIONS.set,
            handle: payload => setPortalTheme(payload, injector)
         };
      }
   };
}

async function setPortalTheme(
   payload: unknown,
   injector: Injector
): Promise<WidgetThemeSetResponse> {
   const preferences = injector.get(PortalThemePreferenceService);
   const runtime = injector.get(RuntimeConfigService);
   const name = themeName(payload);
   if (!supportedThemes(runtime).includes(name)) {
      throw new Error('unsupported_portal_theme');
   }
   return { name: await preferences.set(name) };
}

function themeName(payload: unknown): string {
   if (!payload || typeof payload !== 'object') {
      throw new Error('invalid_portal_theme');
   }
   const name = (payload as Partial<WidgetThemeSetRequest>).name;
   if (typeof name !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(name)) {
      throw new Error('invalid_portal_theme');
   }
   return name;
}

function supportedThemes(runtime: RuntimeConfigService): string[] {
   const config = runtime.config();
   const themes = config.branding?.themes?.map(theme => theme.name) ?? [];
   if (themes.length) return themes;
   if (config.branding?.supportedThemes?.length) {
      return config.branding.supportedThemes;
   }
   return [config.branding?.defaultTheme ?? config.theme];
}
