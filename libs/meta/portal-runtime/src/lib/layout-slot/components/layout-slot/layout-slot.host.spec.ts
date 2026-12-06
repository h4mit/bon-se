import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import {
   AppSettingsService,
   IntentBus,
   LocalizationService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import {
   WIDGET_COMMUNICATION_ACTIONS as communicationActions,
   type WidgetHostApi
} from '@metabase-workspace/meta/widget-contracts';
import {
   WidgetLoaderService,
   WidgetRegistryService
} from '@metabase-workspace/meta/widget-runtime';
import { of, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { LayoutSlot } from './layout-slot';

const TAG = 'mbw-host-probe';
if (!customElements.get(TAG))
   customElements.define(TAG, class extends HTMLElement {});
const SYNC_ERROR_TAG = 'mbw-host-sync-error-probe';
if (!customElements.get(SYNC_ERROR_TAG)) {
   customElements.define(
      SYNC_ERROR_TAG,
      class extends HTMLElement {
         connectedCallback(): void {
            this.dispatchEvent(
               new CustomEvent('widget-event', {
                  detail: {
                     type: 'error',
                     widgetId: 'sync-error-widget',
                     message: 'connected callback failed'
                  }
               })
            );
         }
      }
   );
}

type ProbeElement = HTMLElement & {
   widgetHost: WidgetHostApi;
   widgetContext: {
      theme: { name: string };
      permissions: Record<string, string[]>;
   };
};

async function mountSlot(elementTag = TAG, widgetId = 'probe-widget-1.0.0') {
   const settings = signal({
      locale: 'fa',
      theme: 'light',
      themeMode: 'system'
   });
   const resolvedThemeMode = signal<'light' | 'dark'>('light');
   const intents$ = new Subject<{ action: string; payload: unknown }>();
   const releaseStyles = vi.fn();
   TestBed.configureTestingModule({
      imports: [LayoutSlot],
      providers: [
         provideRouter([]),
         provideHttpClient(),
         {
            provide: ActivatedRoute,
            useValue: { url: of([]), snapshot: { url: [] }, parent: null }
         },
         {
            provide: AppSettingsService,
            useValue: { settings, resolvedThemeMode }
         },
         {
            provide: RuntimeConfigService,
            useValue: {
               config: signal({ tenantId: 'partner', locale: 'fa' }),
               channel: () => 'web',
               widgetPermissions: signal({ 'partner-widget-loan': ['VIEW'] }),
               portalRoute: (path: string) => `/partner/fa/${path}`
            }
         },
         {
            provide: LocalizationService,
            useValue: { t: (key: string) => key }
         },
         { provide: IntentBus, useValue: { intents$, dispatch: vi.fn() } },
         {
            provide: WidgetRegistryService,
            useValue: { has: () => true, registerRemote: vi.fn() }
         },
         {
            provide: WidgetLoaderService,
            useValue: {
               resolve: vi.fn().mockResolvedValue({
                  success: true,
                  registration: { elementTag }
               }),
               acquireStyles: vi.fn(() => releaseStyles)
            }
         }
      ]
   });
   const fixture = TestBed.createComponent(LayoutSlot);
   fixture.componentRef.setInput('widgetId', widgetId);
   fixture.detectChanges();
   await fixture.whenStable();
   const element = () =>
      fixture.nativeElement.querySelector(elementTag) as ProbeElement | null;
   return {
      fixture,
      settings,
      resolvedThemeMode,
      intents$,
      releaseStyles,
      element
   };
}

async function mountFailedSlot(error: unknown, fillViewportState = false) {
   TestBed.configureTestingModule({
      imports: [LayoutSlot],
      providers: [
         provideRouter([]),
         provideHttpClient(),
         {
            provide: ActivatedRoute,
            useValue: { url: of([]), snapshot: { url: [] }, parent: null }
         },
         {
            provide: AppSettingsService,
            useValue: {
               settings: signal({
                  locale: 'fa',
                  theme: 'light',
                  themeMode: 'system'
               }),
               resolvedThemeMode: signal('light')
            }
         },
         {
            provide: RuntimeConfigService,
            useValue: {
               config: signal({ tenantId: 'partner', locale: 'fa' }),
               channel: () => 'web',
               widgetPermissions: signal({})
            }
         },
         {
            provide: LocalizationService,
            useValue: { t: (key: string) => key }
         },
         {
            provide: IntentBus,
            useValue: { intents$: new Subject(), dispatch: vi.fn() }
         },
         {
            provide: WidgetRegistryService,
            useValue: { has: () => true, registerRemote: vi.fn() }
         },
         {
            provide: WidgetLoaderService,
            useValue: {
               resolve: vi.fn().mockResolvedValue(error),
               acquireStyles: vi.fn()
            }
         }
      ]
   });
   const fixture = TestBed.createComponent(LayoutSlot);
   fixture.componentRef.setInput('widgetId', 'failed-widget-1.0.0');
   fixture.componentRef.setInput('fillViewportState', fillViewportState);
   fixture.detectChanges();
   await fixture.whenStable();
   fixture.detectChanges();
   return fixture;
}

async function mountUnresolvedSlot(resolutionPending: boolean) {
   const resolve = vi.fn();
   TestBed.configureTestingModule({
      imports: [LayoutSlot],
      providers: [
         provideRouter([]),
         provideHttpClient(),
         {
            provide: ActivatedRoute,
            useValue: { url: of([]), snapshot: { url: [] }, parent: null }
         },
         {
            provide: AppSettingsService,
            useValue: {
               settings: signal({
                  locale: 'fa',
                  theme: 'light',
                  themeMode: 'system'
               }),
               resolvedThemeMode: signal('light')
            }
         },
         {
            provide: RuntimeConfigService,
            useValue: {
               config: signal({ tenantId: 'partner', locale: 'fa' }),
               channel: () => 'web',
               widgetPermissions: signal({})
            }
         },
         {
            provide: LocalizationService,
            useValue: { t: (key: string) => key }
         },
         {
            provide: IntentBus,
            useValue: { intents$: new Subject(), dispatch: vi.fn() }
         },
         {
            provide: WidgetRegistryService,
            useValue: { has: () => false, registerRemote: vi.fn() }
         },
         {
            provide: WidgetLoaderService,
            useValue: { resolve, acquireStyles: vi.fn() }
         }
      ]
   });
   const fixture = TestBed.createComponent(LayoutSlot);
   fixture.componentRef.setInput('widgetId', 'unresolved-widget-1.0.0');
   fixture.componentRef.setInput('resolutionPending', resolutionPending);
   fixture.detectChanges();
   await fixture.whenStable();
   return { fixture, resolve };
}

describe('LayoutSlot widget host', () => {
   it('keeps one host API while the widget context changes', async () => {
      const { fixture, settings, resolvedThemeMode, element } =
         await mountSlot();
      const host = element()?.widgetHost;
      expect(host).toBeDefined();
      expect(element()?.widgetContext.theme).toMatchObject({
         mode: 'system',
         resolvedMode: 'light'
      });

      settings.set({ locale: 'fa', theme: 'sport', themeMode: 'dark' });
      resolvedThemeMode.set('dark');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(element()?.widgetContext.theme).toMatchObject({
         name: 'sport',
         mode: 'dark',
         resolvedMode: 'dark'
      });
      expect(element()?.widgetContext.permissions).toEqual({
         'partner-widget-loan': ['VIEW']
      });
      expect(element()?.widgetHost).toBe(host);
   });

   it('ends the widget intent subscriptions and styles when it unmounts', async () => {
      const { fixture, intents$, releaseStyles, element } = await mountSlot();
      const callback = vi.fn();
      element()?.widgetHost.subscribe('transfer.completed', callback);
      expect(intents$.observed).toBe(true);

      fixture.componentRef.setInput('widgetId', null);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(element()).toBeNull();
      expect(intents$.observed).toBe(false);
      expect(releaseStyles).toHaveBeenCalledTimes(1);
      intents$.next({ action: 'transfer.completed', payload: {} });
      expect(callback).not.toHaveBeenCalled();
   });

   it('refuses mailbox access from an unrelated mounted widget', async () => {
      const { fixture, intents$, element } = await mountSlot();
      const callback = vi.fn();
      expect(() =>
         element()?.widgetHost.subscribe(communicationActions.event, callback)
      ).toThrow('communication_source_forbidden');
      await expect(
         element()?.widgetHost.execute({
            action: communicationActions.send,
            payload: { sourceServiceId: 'widget-chat-1.0.0' }
         })
      ).rejects.toThrow('communication_source_forbidden');
      intents$.next({
         action: communicationActions.event,
         payload: {
            version: 1,
            type: 'chat.message.created',
            data: { text: 'private' }
         }
      });
      expect(callback).not.toHaveBeenCalled();
      expect(intents$.observed).toBe(false);
      fixture.destroy();
   });

   it('binds capabilities to the mounted release and revokes the old API on replacement', async () => {
      const { fixture, intents$, element } = await mountSlot(
         TAG,
         'widget-chat-1.0.0'
      );
      const oldHost = element()?.widgetHost;
      if (!oldHost) throw new Error('widget_not_mounted');
      const callback = vi.fn();
      oldHost.subscribe(communicationActions.event, callback);
      intents$.next({
         action: communicationActions.event,
         payload: { version: 1, type: 'notification.created' }
      });
      expect(callback).not.toHaveBeenCalled();
      intents$.next({
         action: communicationActions.event,
         payload: { version: 1, type: 'chat.message.created' }
      });
      expect(callback).toHaveBeenCalledTimes(1);
      fixture.componentRef.setInput('widgetId', 'widget-notifications-1.0.0');
      fixture.detectChanges();
      await fixture.whenStable();
      expect(element()?.widgetHost).not.toBe(oldHost);
      await expect(
         oldHost.execute({ action: communicationActions.read })
      ).rejects.toThrow('widget_host_unmounted');
      expect(() =>
         oldHost.subscribe(communicationActions.event, callback)
      ).toThrow('widget_host_unmounted');
      expect(intents$.observed).toBe(false);
      fixture.destroy();
   });

   it('shows an in-slot fallback when the widget loader fails', async () => {
      const captureError = vi.fn();
      const telemetryWindow = window as Window & {
         MetaBaseTelemetry?: { captureError: typeof captureError };
      };
      telemetryWindow.MetaBaseTelemetry = { captureError };
      const fixture = await mountFailedSlot({
         success: false,
         error: 'integrity mismatch'
      });

      expect(
         fixture.nativeElement.querySelector('lib-widget-unavailable')
      ).toBeInstanceOf(HTMLElement);
      expect(
         fixture.nativeElement.querySelector('.widget-unavailable')?.classList
      ).not.toContain('widget-unavailable--borderless');
      expect(fixture.nativeElement.textContent).toContain(
         'layout.widget.unavailable'
      );
      expect(
         fixture.nativeElement.querySelector('.layout-slot')?.classList
      ).not.toContain('layout-slot--fill-viewport-state');
      expect(captureError).toHaveBeenCalledWith('integrity mismatch', {
         widgetId: 'failed-widget-1.0.0',
         boundary: 'widget-loader'
      });
      delete telemetryWindow.MetaBaseTelemetry;
   });

   it('keeps unresolved widget metadata loading until resolution completes', async () => {
      const { fixture, resolve } = await mountUnresolvedSlot(true);

      expect(
         fixture.nativeElement.querySelector('.layout-slot__loading')
      ).toBeInstanceOf(HTMLElement);
      expect(
         fixture.nativeElement.querySelector('lib-widget-unavailable')
      ).toBeNull();
      expect(resolve).not.toHaveBeenCalled();
   });

   it('shows the fallback when assigned widget metadata cannot be resolved', async () => {
      const { fixture, resolve } = await mountUnresolvedSlot(false);

      expect(
         fixture.nativeElement.querySelector('lib-widget-unavailable')
      ).toBeInstanceOf(HTMLElement);
      expect(resolve).not.toHaveBeenCalled();
   });

   it('centers a single unavailable widget in the viewport', async () => {
      const fixture = await mountFailedSlot(
         { success: false, error: 'integrity mismatch' },
         true
      );

      expect(
         fixture.nativeElement.querySelector('.layout-slot')?.classList
      ).toContain('layout-slot--fill-viewport-state');
      expect(
         fixture.nativeElement.querySelector('.widget-unavailable')?.classList
      ).toContain('widget-unavailable--borderless');
   });

   it('replaces a mounted widget with the fallback after a provider error', async () => {
      const { fixture, intents$, releaseStyles, element } = await mountSlot();
      const callback = vi.fn();
      element()?.widgetHost.subscribe('transfer.completed', callback);
      element()?.dispatchEvent(
         new CustomEvent('widget-event', {
            detail: {
               type: 'error',
               widgetId: 'probe-widget-1.0.0',
               message: 'provider failed'
            },
            bubbles: true
         })
      );
      fixture.detectChanges();

      expect(element()).toBeNull();
      expect(
         fixture.nativeElement.querySelector('lib-widget-unavailable')
      ).toBeInstanceOf(HTMLElement);
      expect(releaseStyles).toHaveBeenCalledTimes(1);
      expect(intents$.observed).toBe(false);
      intents$.next({ action: 'transfer.completed', payload: {} });
      expect(callback).not.toHaveBeenCalled();
   });

   it('removes a widget that reports an error from connectedCallback', async () => {
      const { fixture, releaseStyles, element } =
         await mountSlot(SYNC_ERROR_TAG);
      fixture.detectChanges();

      expect(element()).toBeNull();
      expect(
         fixture.nativeElement.querySelector('lib-widget-unavailable')
      ).toBeInstanceOf(HTMLElement);
      expect(releaseStyles).toHaveBeenCalledTimes(1);
   });
});
