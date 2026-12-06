import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { SessionUnavailable } from './session-unavailable';

describe('SessionUnavailable', () => {
   const locale = signal('fa');
   const router = { navigateByUrl: jest.fn() };
   beforeEach(() => {
      locale.set('fa');
      jest.resetAllMocks();
      TestBed.configureTestingModule({
         imports: [SessionUnavailable],
         providers: [
            { provide: Router, useValue: router },
            {
               provide: RuntimeConfigService,
               useValue: {
                  config: () => ({ locale: locale() }),
                  portalRoute: (path: string) => `/metati/${locale()}/${path}`
               }
            }
         ]
      });
   });

   it.each([
      ['fa', 'rtl', 'تلاش مجدد'],
      ['en', 'ltr', 'Try again']
   ])('shows localized recovery controls in %s', (lang, dir, label) => {
      locale.set(lang);
      const fixture = TestBed.createComponent(SessionUnavailable);
      fixture.detectChanges();
      expect(
         fixture.nativeElement.querySelector('main').getAttribute('dir')
      ).toBe(dir);
      expect(
         fixture.nativeElement.querySelector('button').textContent
      ).toContain(label);
      expect(
         fixture.nativeElement.querySelector('h1').textContent
      ).not.toContain('auth.');
   });

   it('disables duplicate retries and restores the button if navigation fails', async () => {
      let reject!: (reason: Error) => void;
      router.navigateByUrl.mockReturnValue(
         new Promise<boolean>((_, fail) => {
            reject = fail;
         })
      );
      const fixture = TestBed.createComponent(SessionUnavailable);
      fixture.detectChanges();
      const retry = fixture.componentInstance.retry();
      fixture.detectChanges();
      await fixture.componentInstance.retry();
      expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
      expect(router.navigateByUrl).toHaveBeenCalledWith(
         '/metati/fa/dashboard',
         { replaceUrl: true }
      );
      expect(fixture.nativeElement.querySelector('button').disabled).toBe(true);
      expect(
         fixture.nativeElement.querySelector('[role="status"]').textContent
      ).toContain('در حال دریافت');
      reject(new Error('navigation failed'));
      await retry;
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('button').disabled).toBe(
         false
      );
   });
});
