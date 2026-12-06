import { TestBed } from '@angular/core/testing';
import { METABASE_WIDGET_RUNTIME } from '@metabase-workspace/meta/widget-contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScriptLoaderService } from './script-loader.service';
import { WidgetRuntimePreloader } from './widget-runtime-preloader.service';

describe('WidgetRuntimePreloader', () => {
   const scripts = {
      loadRuntime: vi.fn().mockResolvedValue({ success: true })
   };
   const idleCallbacks: (() => void)[] = [];

   function configure() {
      TestBed.configureTestingModule({
         providers: [{ provide: ScriptLoaderService, useValue: scripts }]
      });
      return TestBed.inject(WidgetRuntimePreloader);
   }

   beforeEach(() => {
      scripts.loadRuntime.mockClear();
      idleCallbacks.length = 0;
      vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
         idleCallbacks.push(callback);
         return 1;
      });
   });

   afterEach(() => vi.unstubAllGlobals());

   it('does not load the runtime during start, only when the main thread is idle', () => {
      configure().start();

      expect(scripts.loadRuntime).not.toHaveBeenCalled();
      idleCallbacks[0]();
      expect(scripts.loadRuntime).toHaveBeenCalledWith(METABASE_WIDGET_RUNTIME);
   });

   it('starts only once', () => {
      const preloader = configure();
      preloader.start();
      preloader.start();

      expect(idleCallbacks).toHaveLength(1);
   });

   it('falls back to a timer when requestIdleCallback is unavailable', () => {
      vi.useFakeTimers();
      vi.stubGlobal('requestIdleCallback', undefined);
      configure().start();

      vi.runAllTimers();

      expect(scripts.loadRuntime).toHaveBeenCalledTimes(1);
      vi.useRealTimers();
   });
});
