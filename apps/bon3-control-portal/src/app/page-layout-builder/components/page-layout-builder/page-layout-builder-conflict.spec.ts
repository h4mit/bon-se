import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import {
   api,
   locale,
   makeFixture,
   portal
} from './page-layout-builder.test-helpers';

describe('page draft conflict', () => {
   it.each(['fa', 'en'] as const)(
      'recovers from a stale draft in %s without losing edits',
      async language => {
         const fixture = await makeFixture();
         locale.set(language);
         portal.set('portal');
         TestBed.tick();
         await fixture.whenStable();
         const store = fixture.componentInstance.store;
         store.form.patchValue({
            labelFa: 'ویرایش محلی',
            path: 'home',
            labelEn: 'Home'
         });
         api.save.mockRejectedValueOnce(
            new HttpErrorResponse({
               status: 409,
               error: { code: 'page_changed' }
            })
         );

         await store.publish();
         expect(api.save.mock.calls[0][3]).toBe('legacy:1');
         expect(api.publish).not.toHaveBeenCalled();
         expect(store.form.controls.labelFa.value).toBe('ویرایش محلی');
         expect(store.draftConflict()).toBe(true);
         await store.save();
         expect(api.save).toHaveBeenCalledTimes(1);

         fixture.detectChanges();
         const reload = fixture.nativeElement.querySelector(
            '[role="alert"] button'
         ) as HTMLButtonElement;
         expect(reload.textContent?.trim()).toBe(
            language === 'fa'
               ? 'کنار گذاشتن تغییرات محلی و بازخوانی پیش‌نویس'
               : 'Discard local edits and reload draft'
         );
         reload.click();
         TestBed.tick();
         await fixture.whenStable();
         store.form.patchValue({
            labelFa: 'پیش‌نویس تازه',
            path: 'home',
            labelEn: 'Home'
         });
         await store.publish();
         expect(api.publish).toHaveBeenCalledWith(
            'portal',
            'dashboard',
            'legacy:2'
         );
         await store.save();
         expect(api.save.mock.calls.at(-1)?.[3]).toBe('legacy:3');
      }
   );
});
