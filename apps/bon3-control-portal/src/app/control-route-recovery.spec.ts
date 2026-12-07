import { DOCUMENT, Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import {
   NavigationError,
   NavigationStart,
   Router,
   type RouterStateSnapshot
} from '@angular/router';
import { Subject } from 'rxjs';
import { completedControlForm } from './auth/utils/control-auth-navigation';
import { watchControlRouteRecovery } from './control-route-recovery';

function navigation(previous: string | null, info?: unknown) {
   const events = new Subject<NavigationStart | NavigationError>();
   const doc = document.implementation.createHTMLDocument();
   doc.body.innerHTML = '<script type="module" src="main.js"></script>';
   const fetch = vi.fn((_url: URL, _options: RequestInit) =>
      Promise.resolve(new Response('', { status: 404 }))
   );
   Object.defineProperties(doc, {
      baseURI: { value: 'https://control.test/' },
      defaultView: {
         value: { fetch, location: { origin: 'https://control.test' } }
      }
   });
   const router = {
      events,
      lastSuccessfulNavigation: () => previous && { finalUrl: previous },
      currentNavigation: () => ({ extras: { info } })
   };
   TestBed.configureTestingModule({
      providers: [
         { provide: Router, useValue: router },
         { provide: DOCUMENT, useValue: doc },
         {
            provide: Location,
            useValue: { prepareExternalUrl: (url: string) => url }
         }
      ]
   });
   TestBed.runInInjectionContext(watchControlRouteRecovery);
   events.next(new NavigationStart(5, '/change-password'));
   events.next(
      new NavigationError(
         5,
         '/change-password',
         new TypeError('Importing a module script failed.'),
         { url: '/change-password' } as RouterStateSnapshot
      )
   );
   return { events, fetch };
}

describe('Control route recovery', () => {
   beforeEach(() => vi.clearAllMocks());

   it.each([null, '/dashboard?tab=pages'])(
      'can recover when leaving %s',
      previous => {
         const { fetch } = navigation(previous);
         expect(fetch).toHaveBeenCalledTimes(1);
      }
   );
   it('can recover after the form has completed login', () => {
      const { fetch } = navigation('/login', completedControlForm.info);
      expect(fetch).toHaveBeenCalledTimes(1);
   });
   it.each([
      '/services/layouts/active',
      '/login',
      '/setup',
      '/change-password'
   ])('protects the active form on %s', previous => {
      const { fetch } = navigation(previous);
      expect(fetch).not.toHaveBeenCalled();
   });
   it('aborts a pending recovery when the user starts a different navigation', () => {
      const { events, fetch } = navigation('/dashboard');
      const signal = fetch.mock.calls[0][1].signal;
      events.next(new NavigationStart(6, '/users'));
      expect(signal?.aborted).toBe(true);
   });
});
