import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { NavigationHistory } from './navigation-history.service';

describe('NavigationHistory', () => {
   const events = new Subject<unknown>();

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [{ provide: Router, useValue: { events } }]
      });
   });

   it('cannot go back after the first completed navigation', () => {
      const history = TestBed.inject(NavigationHistory);
      expect(history.canGoBack()).toBe(false);

      events.next(new NavigationEnd(1, '/not-found', '/not-found'));
      expect(history.canGoBack()).toBe(false);
   });

   it('can go back once the user navigated inside the app', () => {
      const history = TestBed.inject(NavigationHistory);
      events.next(new NavigationEnd(1, '/a', '/a'));
      events.next(new NavigationEnd(2, '/b', '/b'));

      expect(history.canGoBack()).toBe(true);
   });
});
