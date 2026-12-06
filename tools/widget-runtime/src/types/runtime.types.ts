import type * as angularCommon from '@angular/common';
import type * as angularCommonHttp from '@angular/common/http';
import type * as angularCore from '@angular/core';
import type * as angularCoreRxjsInterop from '@angular/core/rxjs-interop';
import type * as angularElements from '@angular/elements';
import type * as angularForms from '@angular/forms';
import type * as angularFormsSignals from '@angular/forms/signals';
import type * as angularPlatformBrowser from '@angular/platform-browser';
import type * as angularRouter from '@angular/router';
import type * as rxjs from 'rxjs';
import type { teyfComponentLoaders } from '@teyf/design-system/loaders';
import { RUNTIME_ID, RUNTIME_VERSION } from '../../runtime-version.mts';
export type Runtime = Readonly<{
   id: typeof RUNTIME_ID;
   version: typeof RUNTIME_VERSION;
   dependencies: Readonly<{ angular: '21.2'; rxjs: '7.8'; teyf: string }>;
   /** Consumes component imports requested synchronously by one widget bundle. */
   whenTeyfReady: () => Promise<void>;
   runWidget: (
      widgetId: string,
      adapters: readonly string[],
      initialize: () => unknown
   ) => void;
   registerWidget: (
      widgetId: string,
      tag: string,
      component: angularCore.Type<unknown>,
      config: angularCore.ApplicationConfig
   ) => Promise<void>;
   modules: Readonly<{
      angularCommon: typeof angularCommon;
      angularCommonHttp: typeof angularCommonHttp;
      angularCore: typeof angularCore;
      angularCoreRxjsInterop: typeof angularCoreRxjsInterop;
      angularElements: typeof angularElements;
      angularForms: typeof angularForms;
      angularFormsSignals: typeof angularFormsSignals;
      angularPlatformBrowser: typeof angularPlatformBrowser;
      angularRouter: typeof angularRouter;
      rxjs: typeof rxjs;
      /** One lazy loader per Teyf component subpath (e.g. `base/button`). */
      teyf: typeof teyfComponentLoaders;
      teyfAngular: Readonly<Record<string, unknown>>;
   }>;
}>;
declare global {
   interface Window {
      MetaBaseWidgetRuntime?: Runtime;
   }
}
