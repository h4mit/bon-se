import { TestBed } from '@angular/core/testing';
import {
   scopeGlobalSelector,
   WidgetStyleScopeService
} from './widget-style-scope.service';

describe('WidgetStyleScopeService', () => {
   let service: WidgetStyleScopeService;

   const injectWidgetStyle = (id: string): HTMLStyleElement => {
      const style = document.createElement('style');
      style.id = `metabase-widget-style-${id}`;
      style.textContent = 'body { color: red; }';
      document.head.appendChild(style);
      return style;
   };

   beforeEach(() => {
      service = TestBed.inject(WidgetStyleScopeService);
   });

   afterEach(() => {
      document.head
         .querySelectorAll('style[id^="metabase-widget-style-"]')
         .forEach(style => style.remove());
   });

   it('keeps a claimed widget style disabled until the widget is mounted', () => {
      const before = service.snapshot();
      const style = injectWidgetStyle('a');
      service.claim('a.js', before);
      expect(style.disabled).toBe(true);

      const release = service.acquire('a.js');
      expect(style.disabled).toBe(false);

      release();
      expect(style.disabled).toBe(true);
   });

   it('keeps the style enabled until the last instance unmounts', () => {
      const before = service.snapshot();
      const style = injectWidgetStyle('a');
      service.claim('a.js', before);

      const first = service.acquire('a.js');
      const second = service.acquire('a.js');
      first();
      first();
      expect(style.disabled).toBe(false);
      second();
      expect(style.disabled).toBe(true);
   });

   it('does not touch styles claimed by other widgets', () => {
      const beforeA = service.snapshot();
      const a = injectWidgetStyle('a');
      service.claim('a.js', beforeA);
      const beforeB = service.snapshot();
      const b = injectWidgetStyle('b');
      service.claim('b.js', beforeB);

      service.acquire('b.js');
      expect(a.disabled).toBe(true);
      expect(b.disabled).toBe(false);
   });
});

describe('scopeGlobalSelector', () => {
   it('confines page-global selectors to the widget element', () => {
      expect(scopeGlobalSelector('body', 'w-x')).toBe('w-x');
      expect(scopeGlobalSelector('html', 'w-x')).toBe('w-x');
      expect(scopeGlobalSelector(':root', 'w-x')).toBe('w-x');
      expect(scopeGlobalSelector('body .card', 'w-x')).toBe('w-x .card');
      expect(scopeGlobalSelector('*', 'w-x')).toBe('w-x, w-x *');
      expect(scopeGlobalSelector('*::before', 'w-x')).toBe(
         'w-x::before, w-x *::before'
      );
   });

   it('leaves widget-specific selectors untouched', () => {
      for (const selector of [
         '.card',
         'button',
         'body-copy',
         'html-view',
         'body.dark',
         '.a *'
      ]) {
         expect(scopeGlobalSelector(selector, 'w-x')).toBe(selector);
      }
   });
});
