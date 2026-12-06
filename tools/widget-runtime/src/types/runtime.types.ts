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
import { RUNTIME_ID, RUNTIME_VERSION } from '../../runtime-version.mts';
export type Runtime = Readonly<{
   id: typeof RUNTIME_ID;
   version: typeof RUNTIME_VERSION;
   dependencies: Readonly<{ angular: string; rxjs: '7.8' }>;
   ensureComponents(tags: readonly string[]): Promise<void>;
   registerWidget: (
      widgetId: string,
      tag: string,
      component: angularCore.Type<unknown>,
      config: angularCore.ApplicationConfig,
      tags?: readonly string[]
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
   }>;
}>;
declare global {
   interface Window {
      Bon3WidgetRuntime?: Runtime;
   }
}
