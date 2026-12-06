import type { Runtime } from './types/runtime.types';
import * as angularCommon from '@angular/common';
import * as angularCommonHttp from '@angular/common/http';
import * as angularCore from '@angular/core';
import * as angularCoreRxjsInterop from '@angular/core/rxjs-interop';
import * as angularElements from '@angular/elements';
import * as angularForms from '@angular/forms';
import * as angularFormsSignals from '@angular/forms/signals';
import * as angularPlatformBrowser from '@angular/platform-browser';
import * as angularRouter from '@angular/router';
import {
   createAngularAdapterRuntime,
   createTeyfLoaders,
   provideTeyfTheme
} from '@teyf/angular/runtime';
import { TEYF_VERSION } from '@teyf/design-system/core';
import { teyfComponentLoaders } from '@teyf/design-system/loaders';
import teyfTheme from '@teyf/design-system/styles/theme.css?inline';
import * as rxjs from 'rxjs';
import { RUNTIME_ID, RUNTIME_VERSION } from '../runtime-version.mts';

const id = RUNTIME_ID;
const version = RUNTIME_VERSION;

const existing = window.MetaBaseWidgetRuntime;
if (existing && (existing.id !== id || existing.version !== version)) {
   throw new Error(
      `Bon3 widget runtime conflict: ${existing.id}@${existing.version}`
   );
}

/** One definition per custom element tag, shared by repeated registrations. */
const definitions = new Map<string, Promise<void>>();

async function defineWidget(
   tag: string,
   component: angularCore.Type<unknown>,
   config: angularCore.ApplicationConfig
): Promise<void> {
   if (!customElements.get(tag)) {
      const app = await angularPlatformBrowser.createApplication(config);
      if (customElements.get(tag)) {
         app.destroy();
      } else {
         customElements.define(
            tag,
            angularElements.createCustomElement(component, {
               injector: app.injector
            })
         );
      }
   }
}

if (!existing) {
   provideTeyfTheme(teyfTheme);
   const teyf = createTeyfLoaders(teyfComponentLoaders);
   const adapters = createAngularAdapterRuntime();
   window.MetaBaseWidgetRuntime = Object.freeze<Runtime>({
      id,
      version,
      whenTeyfReady: teyf.whenReady,
      runWidget: (
         widgetId: string,
         names: readonly string[],
         initialize: () => unknown
      ) => {
         const registry = window as Window & {
            MetaBaseWidgets?: { ready?: Record<string, Promise<void>> };
         };
         registry.MetaBaseWidgets ??= {};
         registry.MetaBaseWidgets.ready ??= {};
         const ready = adapters.prepare(names, initialize);
         registry.MetaBaseWidgets.ready[widgetId] = ready;
         void ready.catch(() => undefined);
      },
      registerWidget: async (
         widgetId: string,
         tag: string,
         component: angularCore.Type<unknown>,
         config: angularCore.ApplicationConfig
      ) => {
         // A bundle can run again (retry after a failed bootstrap, the same
         // widget built for another locale). Each run must not create another
         // Angular application: an unused one is never destroyed and its
         // injector, router and timers stay in memory for the whole session.
         let pending = definitions.get(tag);
         if (!pending) {
            pending = defineWidget(tag, component, config);
            definitions.set(tag, pending);
            void pending.catch(() => definitions.delete(tag));
         }
         await pending;
         const registry = window as Window & {
            MetaBaseWidgets?: { widgets?: Record<string, string> };
         };
         registry.MetaBaseWidgets ??= {};
         registry.MetaBaseWidgets.widgets ??= {};
         registry.MetaBaseWidgets.widgets[widgetId] = tag;
      },
      dependencies: Object.freeze({
         angular: '21.2',
         rxjs: '7.8',
         teyf: TEYF_VERSION
      }),
      modules: Object.freeze({
         angularCommon,
         angularCommonHttp,
         angularCore,
         angularCoreRxjsInterop,
         angularElements,
         angularForms,
         angularFormsSignals,
         angularPlatformBrowser,
         angularRouter,
         rxjs,
         teyfAngular: adapters.modules,
         teyf: teyf.loaders
      })
   });
}
