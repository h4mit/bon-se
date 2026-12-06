import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { initializeObservability } from './observability';

bootstrapApplication(App, appConfig)
   .then(() => {
      void initializeObservability().catch(() => {
         console.warn('observability_initialization_failed');
      });
   })
   .catch(err => {
      window.Bon3Telemetry?.captureError(err, { boundary: 'bootstrap' });
      console.error(err);
   });
