import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { initializeObservability } from './observability';

// The Teyf theme starts as `media="print"` so it never blocks the first render;
// the CSP forbids an inline `onload`, so it is applied here.
document
   .querySelector<HTMLLinkElement>('link[data-teyf-theme]')
   ?.setAttribute('media', 'all');

bootstrapApplication(App, appConfig)
   .then(() => {
      void initializeObservability().catch(() => {
         console.warn('observability_initialization_failed');
      });
   })
   .catch(err => {
      window.MetaBaseTelemetry?.captureError(err, { boundary: 'bootstrap' });
      console.error(err);
   });
