import '@angular/compiler';
import { describe, expect, it, vi } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideLocationMocks } from '@angular/common/testing';
import manifest from '@widget-template/manifest';
import { APP_ROUTES } from './app.routes';
import {
   NavigationCancel,
   NavigationEnd,
   NavigationError,
   NavigationSkipped,
   NavigationStart,
   provideRouter,
   Router
} from '@angular/router';
import {
   isWidgetRouterTerminalEvent,
   WidgetComponent
} from './widget.component';

@Component({ template: '' })
class BlankPage {}

describe('host route synchronization', () => {
   async function mount(initialRoute: string) {
      TestBed.configureTestingModule({
         imports: [WidgetComponent],
         providers: [
            provideRouter([{ path: '**', component: BlankPage }]),
            provideLocationMocks()
         ]
      }).overrideComponent(WidgetComponent, {
         set: { template: '', imports: [] }
      });
      const router = TestBed.inject(Router);
      const navigate = vi.spyOn(router, 'navigateByUrl');
      const fixture = TestBed.createComponent(WidgetComponent);
      fixture.componentRef.setInput('widgetConfig', { initialRoute });
      await fixture.whenStable();
      const routeChanges: string[] = [];
      fixture.nativeElement.addEventListener(
         'widget-route-change',
         (event: CustomEvent<{ route: string }>) =>
            routeChanges.push(event.detail.route)
      );
      return { fixture, router, navigate, routeChanges };
   }

   it('navigates to the host route once on mount', async () => {
      const { router, navigate } = await mount('/detail');
      expect(navigate).toHaveBeenCalledExactlyOnceWith('/detail');
      expect(router.url).toBe('/detail');
   });

   it('keeps the current page when context or config change without a new route', async () => {
      const { fixture, router, navigate } = await mount('/');
      await router.navigateByUrl('/detail/child');
      navigate.mockClear();

      fixture.componentRef.setInput('widgetContext', {
         locale: 'en',
         dir: 'ltr'
      });
      fixture.componentRef.setInput('widgetConfig', {
         initialRoute: '/',
         title: 'Updated'
      });
      await fixture.whenStable();

      expect(navigate).not.toHaveBeenCalled();
      expect(router.url).toBe('/detail/child');
      const element = fixture.nativeElement as HTMLElement;
      expect(element.getAttribute('dir')).toBe('ltr');
      expect(element.getAttribute('lang')).toBe('en');
   });

   it('does not navigate again when the host mirrors a route back', async () => {
      const { fixture, router, navigate, routeChanges } = await mount('/');
      await router.navigateByUrl('/list?tab=1#top');
      await router.navigateByUrl('/a%20b/c');
      expect(routeChanges).toEqual(['/list?tab=1#top', '/a%20b/c']);
      navigate.mockClear();

      // The host keeps only the decoded path of the reported route.
      fixture.componentRef.setInput('widgetConfig', { initialRoute: '/a b/c' });
      await fixture.whenStable();
      expect(navigate).not.toHaveBeenCalled();

      await router.navigateByUrl('/list?tab=1');
      navigate.mockClear();
      fixture.componentRef.setInput('widgetConfig', { initialRoute: '/list' });
      await fixture.whenStable();
      expect(navigate).not.toHaveBeenCalled();
      expect(router.url).toBe('/list?tab=1');
   });

   it('follows a changed host route, including its query', async () => {
      const { fixture, router, navigate, routeChanges } = await mount('/');
      navigate.mockClear();

      fixture.componentRef.setInput('widgetConfig', {
         initialRoute: '/detail'
      });
      await fixture.whenStable();
      expect(navigate).toHaveBeenLastCalledWith('/detail');
      expect(router.url).toBe('/detail');

      fixture.componentRef.setInput('widgetConfig', {
         initialRoute: '/detail?tab=2'
      });
      await fixture.whenStable();
      expect(navigate).toHaveBeenLastCalledWith('/detail?tab=2');
      expect(router.url).toBe('/detail?tab=2');
      expect(routeChanges).toEqual([]);
   });
});

describe('publishable Angular routing widget library', () => {
   it('matches the widget name and version in its id', () => {
      expect(manifest.widgetId).toBe(
         `${manifest.elementTag.replace(/^b3w-/, '')}-${manifest.version}`
      );
   });

   it('declares localized artifact entries', () => {
      expect(manifest.locales.fa).toBe('fa/index.js');
      expect(manifest.locales.en).toBe('en/index.js');
   });

   it('provides the entry routes for the selected widget kind', () => {
      const paths = APP_ROUTES.map(r => r.path);
      expect(paths).toEqual(
         expect.arrayContaining(
            manifest.kind === 'authentication'
               ? ['intro', 'login', 'otp', 'register', 'forgot-password']
               : ['', 'detail']
         )
      );
   });

   it('releases navigation state for every terminal router event', () => {
      expect(isWidgetRouterTerminalEvent(new NavigationEnd(1, '/', '/'))).toBe(
         true
      );
      expect(
         isWidgetRouterTerminalEvent(
            new NavigationCancel(2, '/detail', 'cancelled')
         )
      ).toBe(true);
      expect(
         isWidgetRouterTerminalEvent(
            new NavigationError(3, '/detail', new Error('stream failed'))
         )
      ).toBe(true);
      expect(
         isWidgetRouterTerminalEvent(
            new NavigationSkipped(4, '/detail', 'same route')
         )
      ).toBe(true);
      expect(isWidgetRouterTerminalEvent(new NavigationStart(5, '/'))).toBe(
         false
      );
   });
});
