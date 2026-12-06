import '@angular/compiler';
import { describe, expect, it, vi } from 'vitest';
import { WidgetMemoryLocationStrategy } from './widget-memory-location-strategy';

function strategyWithListener(): {
   strategy: WidgetMemoryLocationStrategy;
   listener: ReturnType<typeof vi.fn>;
} {
   const strategy = new WidgetMemoryLocationStrategy();
   const listener = vi.fn();
   strategy.onPopState(listener);
   return { strategy, listener };
}

describe('WidgetMemoryLocationStrategy', () => {
   it('moves back and forward through the widget pages', () => {
      const { strategy, listener } = strategyWithListener();
      strategy.pushState({ step: 1 }, '', '/first', '');
      strategy.pushState({ step: 2 }, '', 'second', 'a=1');

      strategy.back();
      expect(strategy.path()).toBe('/first');
      expect(strategy.getState()).toEqual({ step: 1 });

      strategy.forward();
      expect(strategy.path()).toBe('/second?a=1');
      expect(strategy.getState()).toEqual({ step: 2 });
      expect(listener).toHaveBeenNthCalledWith(1, {
         type: 'popstate',
         state: { step: 1 }
      });
      expect(listener).toHaveBeenCalledTimes(2);
   });

   it('does not add a history step when the same page is pushed again', () => {
      const { strategy } = strategyWithListener();
      strategy.pushState(null, '', '/first', '');
      strategy.pushState(null, '', '/second', '');
      strategy.pushState({ again: true }, '', '/second', '');

      expect(strategy.getState()).toEqual({ again: true });
      strategy.back();
      expect(strategy.path()).toBe('/first');
   });

   it('drops the forward pages after a new navigation', () => {
      const { strategy } = strategyWithListener();
      strategy.pushState(null, '', '/first', '');
      strategy.pushState(null, '', '/second', '');
      strategy.back();
      strategy.pushState(null, '', '/third', '');

      strategy.forward();
      expect(strategy.path()).toBe('/third');
      strategy.back();
      expect(strategy.path()).toBe('/first');
   });

   it('ignores moves past either end of the history', () => {
      const { strategy, listener } = strategyWithListener();
      strategy.back();
      strategy.forward();
      strategy.historyGo(5);

      expect(strategy.path()).toBe('/');
      expect(listener).not.toHaveBeenCalled();
   });

   it('replaces the current page without adding a step', () => {
      const { strategy } = strategyWithListener();
      strategy.pushState(null, '', '/first', '');
      strategy.replaceState({ replaced: true }, '', '/other', '');

      expect(strategy.path()).toBe('/other');
      expect(strategy.getState()).toEqual({ replaced: true });
      strategy.back();
      expect(strategy.path()).toBe('/');
   });
});
