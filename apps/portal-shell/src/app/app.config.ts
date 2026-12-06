import { ApplicationConfig, inject, isDevMode, LOCALE_ID, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withRouterConfig } from '@angular/router';
import { appRoutes } from './app.routes';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';
import { AUTH_API_BASE, AUTH_REFRESH_WITH_COOKIE, authInterceptor, apiResponseInterceptor, disableNativeViewportZoom, errorInterceptor, loadingInterceptor, metabaseControlInterceptor, provideMetaLocaleData, requestIdInterceptor, requestManagerInterceptor, RuntimeConfigService, THEME_MODE_ENABLED, TOAST_CONFIG } from '@metabase-workspace/meta/core';
import { featureProviders } from './providers/feature.providers';
import { PORTAL_RUNTIME_PROVIDERS, provideWidgetI18nBridge } from '@metabase-workspace/meta/portal-runtime';
import { WidgetRuntimePreloader } from '@metabase-workspace/meta/widget-runtime';
import { portalErrorNavigationInterceptor } from './interceptors/portal-error-navigation.interceptor';
import { NavigationHistory } from './services/navigation-history.service';
import { PortalBootstrapWarmup } from './services/portal-bootstrap-warmup.service';
import { PortalTelemetryContext } from './services/portal-telemetry-context.service';
import { PortalUpdateService } from './services/portal-update.service';
import { PortalThemePreferenceService } from './theme/services/portal-theme-preference.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideMetaLocaleData(),
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(
      withFetch(),
      withInterceptors([
        loadingInterceptor,
        requestManagerInterceptor,
        portalErrorNavigationInterceptor,
        errorInterceptor,
        metabaseControlInterceptor,
        apiResponseInterceptor,
        authInterceptor,
        requestIdInterceptor,
      ])
    ),
    {
      provide: LOCALE_ID,
      // Validated when the runtime configuration loads.
      useFactory: () => inject(RuntimeConfigService).config().locale,
    },
    ...PORTAL_RUNTIME_PROVIDERS,
    {
      provide: AUTH_API_BASE,
      useValue: '/api/auth/portal',
    },
    { provide: AUTH_REFRESH_WITH_COOKIE, useValue: true },
    // Light/dark mode is a customer portal feature only.
    { provide: THEME_MODE_ENABLED, useValue: true },
    {
      provide: TOAST_CONFIG,
      useValue: { position: 'top-center' },
    },
    provideRouter(
      appRoutes,
      withRouterConfig({ onSameUrlNavigation: 'reload' })
    ),
    provideAppInitializer(() => disableNativeViewportZoom()),
    provideAppInitializer(() =>
      inject(RuntimeConfigService).initializeRouteContext()
    ),
    provideAppInitializer(() => inject(PortalTelemetryContext).start()),
    provideWidgetI18nBridge(),
    provideServiceWorker('sw.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideAppInitializer(() => {
      inject(NavigationHistory);
    }),
    provideAppInitializer(() => inject(WidgetRuntimePreloader).start()),
    provideAppInitializer(() => inject(PortalBootstrapWarmup).start()),
    provideAppInitializer(() => inject(PortalUpdateService).start()),
    provideAppInitializer(() => inject(PortalThemePreferenceService).start()),
    ...featureProviders,
  ],
};
