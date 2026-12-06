import './styles.scss';

import { createApplication } from '@angular/platform-browser';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import {
   HttpClient,
   provideHttpClient,
   withInterceptors
} from '@angular/common/http';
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
import { createPreviewAuthSession } from './preview-auth-session';

const elements = ['bon3-button', 'bon3-alert'] as const;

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
            ...(import.meta.env.DEV &&
            manifest.kind !== 'authentication' &&
            import.meta.env.VITE_DEV_BEARER_TOKEN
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

if (
   import.meta.env.PROD &&
   window.Bon3WidgetRuntime.version !== manifest.runtime.version
)
   throw new Error('Incompatible widget runtime');

export const ready = import.meta.env.PROD
   ? window.Bon3WidgetRuntime.registerWidget(
        manifest.widgetId,
        manifest.elementTag,
        WidgetComponent,
        applicationConfig,
        elements
     )
   : bootstrapPreview();

async function bootstrapPreview(): Promise<void> {
   const runtimeUrl =
      import.meta.env.VITE_WIDGET_RUNTIME_URL ??
      '/widget-runtime/bon3-angular-3.0.0.js';
   await import(/* @vite-ignore */ runtimeUrl);
   if (window.Bon3WidgetRuntime.version !== manifest.runtime.version)
      throw new Error(
         'The preview runtime version differs from widget.manifest.json'
      );
   await window.Bon3WidgetRuntime.ensureComponents(elements);
   const app = await createApplication(applicationConfig);

   const element = createCustomElement(WidgetComponent, {
      injector: app.injector
   });

   if (!customElements.get(manifest.elementTag)) {
      customElements.define(manifest.elementTag, element);
   }

   const widgetRegistry = (window.Bon3Widgets ??= {});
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
         const portalName =
            import.meta.env.VITE_PREVIEW_PORTAL_NAME?.trim() ??
            PREVIEW_WIDGET_CONTEXT.portalName;
         Object.assign(previewElement, {
            widgetContext: { ...PREVIEW_WIDGET_CONTEXT, portalName },
            widgetHost: createPreviewThemeHost(
               previewElement,
               manifest.kind === 'authentication'
                  ? createPreviewAuthSession(
                       app.injector.get(HttpClient),
                       previewElement,
                       portalName
                    )
                  : undefined
            )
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
