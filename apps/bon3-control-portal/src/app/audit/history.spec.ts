import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { LocalizationService, RuntimeConfigService } from '@bon3/core';
import { History } from './history';

describe('Administrative history', () => {
   let fixture: ComponentFixture<History>;
   let http: HttpTestingController;
   let view: HTMLElement;

   function request() {
      return http.expectOne(
         req => req.method === 'GET' && req.url.endsWith('/audit')
      );
   }

   function submit(action: string) {
      view.querySelector<HTMLInputElement>('[name=action]')!.value = action;
      view
         .querySelector('form')!
         .dispatchEvent(
            new Event('submit', { cancelable: true, bubbles: true })
         );
      fixture.detectChanges();
      TestBed.tick();
   }

   async function load() {
      fixture.detectChanges();
      TestBed.tick();
      const first = request();
      expect(first.request.withCredentials).toBe(true);
      first.flush({
         data: {
            entries: [
               {
                  id: '1',
                  at: '2026-12-01T10:00:00Z',
                  action: 'page.create',
                  actorId: 'actor',
                  targetType: 'page',
                  targetId: 'home'
               }
            ],
            next: '507f1f77bcf86cd799439011'
         }
      });
      await fixture.whenStable();
   }

   beforeEach(() => {
      TestBed.configureTestingModule({
         imports: [History],
         providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            },
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ locale: 'en' }) }
            }
         ]
      });
      fixture = TestBed.createComponent(History);
      view = fixture.nativeElement;
      http = TestBed.inject(HttpTestingController);
   });

   afterEach(() => http.verify());

   it('renders entries and resets the cursor when filters change during pagination', async () => {
      await load();
      expect(view.querySelector('tbody')?.textContent).toContain('page.create');
      view.querySelectorAll<HTMLButtonElement>('nav button')[1].click();
      fixture.detectChanges();
      TestBed.tick();
      const old = request();
      expect(old.request.params.get('before')).toBe('507f1f77bcf86cd799439011');

      submit('  user.create  ');
      expect(old.cancelled).toBe(true);
      const filtered = request();
      expect(filtered.request.params.keys()).toEqual(['action']);
      expect(filtered.request.params.get('action')).toBe('user.create');
      filtered.flush({ data: { entries: [] } });
      await fixture.whenStable();
      expect(view.querySelector('[role=status]')?.textContent).toContain(
         'control.audit.empty'
      );
   });

   it('lets the operator return to the preceding page after a failed request', async () => {
      await load();
      view.querySelectorAll<HTMLButtonElement>('nav button')[1].click();
      fixture.detectChanges();
      TestBed.tick();
      request().flush(null, { status: 503, statusText: 'Unavailable' });
      await fixture.whenStable();
      expect(view.querySelector('[role=alert]')).toBeTruthy();
      view.querySelector<HTMLButtonElement>('nav button')!.click();
      fixture.detectChanges();
      TestBed.tick();
      const previous = request();
      expect(previous.request.params.has('before')).toBe(false);
      previous.flush({ data: { entries: [] } });
      await fixture.whenStable();
      expect(view.querySelector('[role=alert]')).toBeNull();
   });
});
