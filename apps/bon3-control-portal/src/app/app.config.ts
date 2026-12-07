import { ApplicationConfig, inject, LOCALE_ID, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { AppSettingsService, CONTROL_LOCALIZATION_MESSAGES, AUTH_API_BASE, AUTH_REFRESH_WITH_COOKIE, apiResponseInterceptor, authInterceptor, errorInterceptor, loadingInterceptor, bon3ControlInterceptor, LOCALIZATION_MESSAGES, provideBon3LocaleData, requestIdInterceptor, RESOLVE_PORTAL_RUNTIME_CONTEXT, RuntimeConfigService } from '@bon3/core';

import { appRoutes } from './app.routes';
import { watchControlRouteRecovery } from './control-route-recovery';
import { ADMIN_CONTROL_API_BASE } from '@bon3/control-client';
import { provideWidgetI18nBridge } from '@bon3/portal-runtime/bootstrap';

export const appConfig: ApplicationConfig = {
  providers: [
    {
      provide: LOCALIZATION_MESSAGES,
      useValue: CONTROL_LOCALIZATION_MESSAGES,
    },
    provideBon3LocaleData(),
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(
      withFetch(),
      withInterceptors([
        errorInterceptor,
        bon3ControlInterceptor,
        apiResponseInterceptor,
        authInterceptor,
        requestIdInterceptor,
        loadingInterceptor,
      ])
    ),
    provideAppInitializer(() => {
      const runtime = inject(RuntimeConfigService);
      const settings = inject(AppSettingsService);
      return runtime.load().then(() => settings.hydrate(runtime.config()));
    }),
    {
      provide: LOCALE_ID,
      // Validated when the runtime configuration loads.
      useFactory: () => inject(RuntimeConfigService).config().locale,
    },
    {
      provide: AUTH_API_BASE,
      useValue: '/api/auth/portal',
    },
    {
      provide: ADMIN_CONTROL_API_BASE,
      useValue: '/api/admin',
    },
    { provide: RESOLVE_PORTAL_RUNTIME_CONTEXT, useValue: false },
    { provide: AUTH_REFRESH_WITH_COOKIE, useValue: true },
    provideRouter(appRoutes),
    provideAppInitializer(watchControlRouteRecovery),
    provideWidgetI18nBridge(),
  ],
};
