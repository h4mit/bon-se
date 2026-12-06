import './styles.scss';

// In production the MetaBase host page provides Teyf's page theme and the
// Persian font; the standalone dev preview has no host, so it loads Teyf's own
// copies. `theme.css` only names the font (`--app-font-family`), `font.css`
// declares it. Teyf components register through the `@teyf/angular` adapters
// each component imports.
if (import.meta.env.DEV) {
   void import('@teyf/design-system/styles/theme.css');
   void import('@teyf/design-system/styles/font.css');
}

import { createApplication } from '@angular/platform-browser';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { createCustomElement } from '@angular/elements';
import manifest from '@widget-template/manifest';
import {
   APP_ROUTES,
   createWidgetDevAuthInterceptor,
   widgetApiErrorInterceptor,
   WidgetComponent
} from '@widget-template/library';
import { LocationStrategy } from '@angular/common';
import { WidgetMemoryLocationStrategy } from './widget-memory-location-strategy';
import {
   createPreviewThemeHost,
   PREVIEW_WIDGET_CONTEXT
} from './preview-theme-host';
import { installPreviewShell, isPreviewFullBleed } from './preview-shell';

const applicationConfig = {
   providers: [
      provideZonelessChangeDetection(),
      {
         provide: LocationStrategy,
         useClass: WidgetMemoryLocationStrategy
      },
      provideRouter(APP_ROUTES),
      provideHttpClient(
         withInterceptors([
            widgetApiErrorInterceptor,
            ...(import.meta.env.DEV && import.meta.env.VITE_DEV_BEARER_TOKEN
               ? [
                    createWidgetDevAuthInterceptor(
                       import.meta.env.VITE_DEV_BEARER_TOKEN
                    )
                 ]
               : [])
         ])
      )
   ]
};

export const ready = import.meta.env.PROD
   ? window.MetaBaseWidgetRuntime.registerWidget(
        manifest.widgetId,
        manifest.elementTag,
        WidgetComponent,
        applicationConfig
     )
   : bootstrapPreview();

async function bootstrapPreview(): Promise<void> {
   const app = await createApplication(applicationConfig);

   const element = createCustomElement(WidgetComponent, {
      injector: app.injector
   });

   if (!customElements.get(manifest.elementTag)) {
      customElements.define(manifest.elementTag, element);
   }

   const widgetRegistry = (window.MetaBaseWidgets ??= {});
   widgetRegistry.widgets ??= {};
   widgetRegistry.widgets[manifest.widgetId] = manifest.elementTag;

   if (import.meta.env.DEV) {
      const previewElement = document.querySelector<HTMLElement>(
         manifest.elementTag
      );
      installPreviewShell(document, {
         fullBleed: isPreviewFullBleed(previewElement)
      });
      const router = app.injector.get(Router);
      if (previewElement) {
         Object.assign(previewElement, {
            widgetContext: PREVIEW_WIDGET_CONTEXT,
            widgetHost: createPreviewThemeHost(previewElement)
         });
      }

      previewElement?.addEventListener('widget-route-change', event => {
         const route = (event as CustomEvent<{ route?: unknown } | null>).detail
            ?.route;
         if (typeof route !== 'string' || !route.startsWith('/')) return;
         if (location.pathname !== route) {
            history.pushState(null, '', route);
         }
      });
      window.addEventListener('popstate', () => {
         void router.navigateByUrl(location.pathname);
      });

      setTimeout(() => {
         void router.navigateByUrl(location.pathname);
      });
   }
}
// The host observes this promise and reports bootstrap failures. Attach a
// handler immediately to prevent an unhandled rejection before script.onload.
void ready.catch(() => undefined);
