import type { WidgetRuntimeRequirement } from '../types/manifest.types';

export const BON3_WIDGET_RUNTIME = Object.freeze({
   id: 'bon3-angular',
   // 2.0.0: Angular, RxJS, Angular forms and Teyf (one lazy chunk per component).
   version: '2.0.0',
   // The file name carries the exact, immutable runtime contract version.
   scriptUrl: '/widget-runtime/bon3-angular-2.0.0.js',
   scriptType: 'module'
}) satisfies WidgetRuntimeRequirement;
