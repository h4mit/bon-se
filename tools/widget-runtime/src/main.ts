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
import * as rxjs from 'rxjs';
import { RUNTIME_ID, RUNTIME_VERSION } from '../runtime-version.mts';

const id = RUNTIME_ID;
const version = RUNTIME_VERSION;

const existing = window.Bon3WidgetRuntime;
if (existing && (existing.id !== id || existing.version !== version)) {
   throw new Error(
      `Bon3 widget runtime conflict: ${existing.id}@${existing.version}`
   );
}

/** One definition per custom element tag, shared by repeated registrations. */
const definitions = new Map<string, Promise<void>>();
const loaders: Readonly<Record<string, () => Promise<unknown>>> = Object.freeze({
   'bon3-alert': () => import('@bon3/design-system/alert'),
   'bon3-app-header': () => import('@bon3/design-system/app-header'),
   'bon3-bottom-navigation': () => import('@bon3/design-system/bottom-navigation'),
   'bon3-bottom-navigation-item': () => import('@bon3/design-system/bottom-navigation-item'),
   'bon3-button': () => import('@bon3/design-system/button'),
   'bon3-card': () => import('@bon3/design-system/card'),
   'bon3-field': () => import('@bon3/design-system/field'),
   'bon3-icon': () => import('@bon3/design-system/icon'),
   'bon3-menu-item': () => import('@bon3/design-system/menu-item')
});

async function ensureComponents(tags: readonly string[]): Promise<void> {
   await Promise.all([...new Set(tags)].map(async tag => {
      if (!Object.hasOwn(loaders, tag)) throw new Error(`Unsupported design-system element: ${  tag}`);
      if (!customElements.get(tag)) await loaders[tag]();
      if (!customElements.get(tag)) throw new Error(`Element did not register: ${  tag}`);
   }));
}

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
   window.Bon3WidgetRuntime = Object.freeze<Runtime>({
      id,
      version,
      ensureComponents,
      registerWidget: (
         widgetId: string,
         tag: string,
         component: angularCore.Type<unknown>,
         config: angularCore.ApplicationConfig,
         tags: readonly string[] = []
      ) => {
         // A bundle can run again (retry after a failed bootstrap, the same
         // widget built for another locale). Each run must not create another
         // Angular application: an unused one is never destroyed and its
         // injector, router and timers stay in memory for the whole session.
         let pending = definitions.get(tag);
         if (!pending) {
            pending = ensureComponents(tags).then(() => defineWidget(tag, component, config));
            definitions.set(tag, pending);
            void pending.catch(() => definitions.delete(tag));
         }
         const registry = window as Window & {
            Bon3Widgets?: { widgets?: Record<string, string>; ready?: Record<string, Promise<void>> };
         };
         const widgets = (registry.Bon3Widgets ??= {});
         const ready = pending.then(() => {
            widgets.widgets ??= {};
            widgets.widgets[widgetId] = tag;
         });
         widgets.ready ??= {};
         widgets.ready[widgetId] = ready;
         void ready.catch(() => undefined);
         return ready;
      },
      dependencies: Object.freeze({
         angular: angularCore.VERSION.full,
         rxjs: '7.8'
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
         rxjs
      })
   });
}
