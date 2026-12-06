import { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ScrollDetectorDirective } from './scroll-detector.directive';

class ResizeObserverStub implements ResizeObserver {
   readonly observe = vi.fn();
   readonly unobserve = vi.fn();
   readonly disconnect = vi.fn();
   readonly takeRecords = vi.fn(() => []);
}

describe('ScrollDetectorDirective', () => {
   let element: HTMLElement;
   let directive: ScrollDetectorDirective | undefined;
   let scrollPosition: number;
   let minimumScroll: number;
   let maximumScroll: number;

   beforeEach(() => {
      Object.defineProperty(globalThis, 'ResizeObserver', {
         configurable: true,
         value: ResizeObserverStub
      });

      element = document.createElement('div');
      scrollPosition = 0;
      minimumScroll = 0;
      maximumScroll = 300;
      Object.defineProperties(element, {
         clientWidth: { configurable: true, value: 100 },
         scrollWidth: { configurable: true, value: 400 },
         scrollLeft: {
            configurable: true,
            get: () => scrollPosition,
            set: (value: number) => {
               scrollPosition = Math.min(
                  maximumScroll,
                  Math.max(minimumScroll, value)
               );
            }
         }
      });

      TestBed.configureTestingModule({
         providers: [{ provide: ElementRef, useValue: new ElementRef(element) }]
      });
      directive = TestBed.runInInjectionContext(
         () => new ScrollDetectorDirective()
      );
      directive.ngAfterViewInit();
   });

   afterEach(() => directive?.ngOnDestroy());

   it('turns a vertical mouse wheel into horizontal scrolling on the web', () => {
      const event = new WheelEvent('wheel', {
         cancelable: true,
         deltaY: 40
      });

      element.dispatchEvent(event);

      expect(scrollPosition).toBe(40);
      expect(event.defaultPrevented).toBe(true);
   });

   it('scrolls toward the remaining services in RTL layouts', () => {
      element.style.direction = 'rtl';
      minimumScroll = -300;
      maximumScroll = 0;
      const event = new WheelEvent('wheel', {
         cancelable: true,
         deltaY: 40
      });

      element.dispatchEvent(event);

      expect(scrollPosition).toBe(-40);
      expect(event.defaultPrevented).toBe(true);
   });

   it('leaves page scrolling available at the end of the services list', () => {
      scrollPosition = maximumScroll;
      const event = new WheelEvent('wheel', {
         cancelable: true,
         deltaY: 40
      });

      element.dispatchEvent(event);

      expect(scrollPosition).toBe(maximumScroll);
      expect(event.defaultPrevented).toBe(false);
   });

   it('preserves native horizontal trackpad gestures', () => {
      const event = new WheelEvent('wheel', {
         cancelable: true,
         deltaX: 40,
         deltaY: 10
      });

      element.dispatchEvent(event);

      expect(scrollPosition).toBe(0);
      expect(event.defaultPrevented).toBe(false);
   });
});
