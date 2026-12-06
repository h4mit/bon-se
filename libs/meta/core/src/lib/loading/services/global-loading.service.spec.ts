import { TestBed } from '@angular/core/testing';
import { effect, signal } from '@angular/core';
import { GlobalLoadingService } from './global-loading.service';

describe('GlobalLoadingService', () => {
   let service: GlobalLoadingService;

   beforeEach(() => {
      vi.useFakeTimers();
      TestBed.configureTestingModule({
         providers: [GlobalLoadingService]
      });
      service = TestBed.inject(GlobalLoadingService);
   });

   afterEach(() => {
      vi.useRealTimers();
   });

   it('manages tasks and visibility with delay', () => {
      expect(service.isLoading()).toBe(false);
      expect(service.isVisible()).toBe(false);

      const taskId = service.begin();
      expect(service.isLoading()).toBe(true);
      // Not immediately visible before 120ms
      expect(service.isVisible()).toBe(false);

      vi.advanceTimersByTime(120);
      expect(service.isVisible()).toBe(true);

      service.end(taskId);
      expect(service.isLoading()).toBe(false);
      expect(service.isVisible()).toBe(false);
   });

   it('reports the progress of the newest task', () => {
      const first = service.begin(30);
      const second = service.begin(141);

      expect(service.activeProgress()).toBe(100);
      service.end(second);
      expect(service.activeProgress()).toBe(30);
      service.end(first);
      expect(service.activeProgress()).toBeNull();
   });

   it('does not register visible as reactive dependency when begin() is called inside an effect', async () => {
      let effectRunCount = 0;
      const trigger = signal(1);

      TestBed.runInInjectionContext(() => {
         effect(() => {
            // Read trigger
            trigger();
            effectRunCount++;
            // begin() called inside effect (simulating synchronous loadingInterceptor)
            service.begin();
         });
      });

      // Initial run of the effect
      TestBed.flushEffects();
      expect(effectRunCount).toBe(1);

      // Advance timers so visible becomes true
      vi.advanceTimersByTime(150);
      TestBed.flushEffects();

      // Effect should NOT have re-run due to visible changing to true
      expect(effectRunCount).toBe(1);
   });
});
