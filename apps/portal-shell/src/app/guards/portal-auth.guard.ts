import {
   EnvironmentInjector,
   inject,
   runInInjectionContext
} from '@angular/core';
import { CanActivateFn, GuardResult } from '@angular/router';
import {
   AppSettingsService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { PortalBrandingService } from '@metabase-workspace/meta/portal-runtime';
import { firstValueFrom, isObservable } from 'rxjs';
import { PortalThemePreferenceService } from '../theme/services/portal-theme-preference.service';

export const lazyPortalAuthGuard: CanActivateFn = (route, state) => {
   const environmentInjector = inject(EnvironmentInjector);
   const runtime = inject(RuntimeConfigService);
   const settings = inject(AppSettingsService);
   const branding = inject(PortalBrandingService);
   const themePreference = inject(PortalThemePreferenceService);
   return import('@metabase-workspace/shell').then(async module => {
      const result = runInInjectionContext(environmentInjector, () =>
         module.portalAuthGuard(route, state)
      );
      const authResult: GuardResult = isObservable(result)
         ? await firstValueFrom(result)
         : await result;

      if (authResult !== true) return authResult;

      await runtime.load();
      const config = runtime.config();
      settings.hydrate(config);
      branding.apply(config);
      await themePreference.load();
      return true;
   });
};
