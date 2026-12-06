import {
   Directive,
   ElementRef,
   inject,
   signal,
   type AfterViewInit,
   type OnDestroy
} from '@angular/core';

@Directive({
   selector: '[libDetectScroll]',
   exportAs: 'scrollDetector',
   standalone: true
})
export class ScrollDetectorDirective implements AfterViewInit, OnDestroy {
   readonly isScrollable = signal(false);
   private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
   private readonly observer: ResizeObserver;
   private initialCheck: ReturnType<typeof setTimeout> | undefined;

   constructor() {
      this.observer = new ResizeObserver(() => this.check());
   }

   ngAfterViewInit() {
      const element = this.el.nativeElement;
      this.observer.observe(element);
      element.addEventListener('wheel', this.onWheel, { passive: false });
      window.addEventListener('resize', this.check);
      this.initialCheck = setTimeout(() => this.check(), 50);
   }

   ngOnDestroy() {
      clearTimeout(this.initialCheck);
      this.observer.disconnect();
      this.el.nativeElement.removeEventListener('wheel', this.onWheel);
      window.removeEventListener('resize', this.check);
   }

   private readonly onWheel = (event: WheelEvent): void => {
      const element = this.el.nativeElement;
      const hasHorizontalOverflow =
         element.scrollWidth > element.clientWidth + 2;
      const isVerticalGesture = Math.abs(event.deltaY) > Math.abs(event.deltaX);

      if (hasHorizontalOverflow && isVerticalGesture && event.deltaY !== 0) {
         const previousPosition = element.scrollLeft;
         const direction = getComputedStyle(element).direction;
         element.scrollLeft +=
            this.pixelDelta(event, element) * (direction === 'rtl' ? -1 : 1);

         if (element.scrollLeft !== previousPosition) {
            event.preventDefault();
         }
      }
   };

   private pixelDelta(event: WheelEvent, element: HTMLElement): number {
      if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
         return event.deltaY * 16;
      }
      if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
         return event.deltaY * element.clientWidth;
      }
      return event.deltaY;
   }

   private check = () => {
      const el = this.el.nativeElement;
      this.isScrollable.set(el.scrollWidth > el.clientWidth + 2);
   };
}
