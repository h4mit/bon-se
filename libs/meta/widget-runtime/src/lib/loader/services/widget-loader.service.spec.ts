import { TestBed } from '@angular/core/testing';
import { ScriptLoaderService } from './script-loader.service';
import { WidgetLoaderService } from './widget-loader.service';
import { WidgetRegistryService } from '../../registry/services/widget-registry.service';

describe('WidgetLoaderService', () => {
   const scripts = {
      loadRuntime: vi.fn(),
      load: vi.fn(),
      forget: vi.fn()
   };

   beforeEach(() => {
      delete (window as Window & { MetaBaseWidgets?: unknown }).MetaBaseWidgets;
      scripts.loadRuntime.mockReset();
      scripts.load.mockReset();
      scripts.forget.mockReset();
      TestBed.configureTestingModule({
         providers: [
            WidgetLoaderService,
            WidgetRegistryService,
            { provide: ScriptLoaderService, useValue: scripts }
         ]
      });
   });

   it('waits for asynchronous bootstrap before accepting the element', async () => {
      const elementTag = 'test-delayed-widget';
      TestBed.inject(WidgetRegistryService).registerRemote({
         widgetId: 'delayed-widget',
         elementTag,
         scriptUrl: '/widgets/delayed.js'
      });
      let finish: (() => void) | undefined;
      const ready = new Promise<void>(resolve => {
         finish = resolve;
      });
      scripts.load.mockImplementation(async () => {
         Object.assign(window, {
            MetaBaseWidgets: { ready: { 'delayed-widget': ready } }
         });
         return { success: true, url: '/widgets/delayed.js' };
      });
      const pending =
         TestBed.inject(WidgetLoaderService).resolve('delayed-widget');
      await Promise.resolve();
      customElements.define(elementTag, class extends HTMLElement {});
      finish?.();
      await expect(pending).resolves.toMatchObject({ success: true });
   });

   it('reports bootstrap rejection and permits a script retry', async () => {
      TestBed.inject(WidgetRegistryService).registerRemote({
         widgetId: 'rejected-widget',
         elementTag: 'test-rejected-widget',
         scriptUrl: '/widgets/rejected.js'
      });
      scripts.load.mockImplementation(async () => {
         const ready = Promise.reject(new Error('chunk unavailable'));
         void ready.catch(() => undefined);
         Object.assign(window, {
            MetaBaseWidgets: { ready: { 'rejected-widget': ready } }
         });
         return { success: true, url: '/widgets/rejected.js' };
      });
      const result =
         await TestBed.inject(WidgetLoaderService).resolve('rejected-widget');
      expect(result.success).toBe(false);
      expect(scripts.forget).toHaveBeenCalledWith('/widgets/rejected.js');
   });

   it('reports an unknown widget without loading scripts', async () => {
      const result =
         await TestBed.inject(WidgetLoaderService).resolve('missing-widget');

      expect(result).toEqual({
         success: false,
         error: 'Widget not registered: "missing-widget"'
      });
      expect(scripts.load).not.toHaveBeenCalled();
   });

   it('resolves an installed widget whose custom element is registered', async () => {
      const elementTag = 'test-installed-widget';
      if (!customElements.get(elementTag)) {
         customElements.define(elementTag, class extends HTMLElement {});
      }
      TestBed.inject(WidgetRegistryService).registerInstalled({
         widgetId: 'installed-widget',
         elementTag
      });

      const result =
         await TestBed.inject(WidgetLoaderService).resolve('installed-widget');

      expect(result.success).toBe(true);
      expect(scripts.load).not.toHaveBeenCalled();
   });

   it('loads the shared runtime before the remote widget script', async () => {
      const elementTag = 'test-remote-widget';
      TestBed.inject(WidgetRegistryService).registerRemote({
         widgetId: 'remote-widget',
         elementTag,
         scriptUrl: '/widgets/remote.js',
         runtime: {
            id: 'metabase-angular',
            version: '1.0.0',
            scriptUrl: '/widget-runtime/metabase-angular-1.0.0.js'
         }
      });
      scripts.loadRuntime.mockResolvedValue({
         success: true,
         url: '/widget-runtime/metabase-angular-1.0.0.js'
      });
      scripts.load.mockImplementation(async () => {
         if (!customElements.get(elementTag)) {
            customElements.define(elementTag, class extends HTMLElement {});
         }
         return { success: true, url: '/widgets/remote.js' };
      });

      const result =
         await TestBed.inject(WidgetLoaderService).resolve('remote-widget');

      expect(result.success).toBe(true);
      expect(scripts.loadRuntime).toHaveBeenCalledOnce();
      expect(scripts.load).toHaveBeenCalledOnce();
      expect(scripts.loadRuntime.mock.invocationCallOrder[0]).toBeLessThan(
         scripts.load.mock.invocationCallOrder[0]
      );
   });

   it('does not load a widget script when its runtime fails', async () => {
      TestBed.inject(WidgetRegistryService).registerRemote({
         widgetId: 'failed-runtime-widget',
         elementTag: 'test-failed-runtime-widget',
         scriptUrl: '/widgets/failed.js',
         runtime: { id: 'metabase-angular', version: '1.0.0' }
      });
      scripts.loadRuntime.mockResolvedValue({
         success: false,
         url: 'host',
         error: 'runtime conflict'
      });

      const result = await TestBed.inject(WidgetLoaderService).resolve(
         'failed-runtime-widget'
      );

      expect(result).toEqual({
         success: false,
         error: 'runtime conflict'
      });
      expect(scripts.load).not.toHaveBeenCalled();
   });
});
