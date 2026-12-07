import { completedControlForm } from '../auth/utils/control-auth-navigation';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { Setup } from './setup';

const authMock = {
   setup: vi.fn(() => Promise.resolve()),
   profile: signal(null)
} as unknown as ControlAuthService;

describe('Setup', () => {
   beforeEach(async () => {
      vi.clearAllMocks();
      await TestBed.configureTestingModule({
         imports: [Setup],
         providers: [
            provideRouter([]),
            { provide: ControlAuthService, useValue: authMock },
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      }).compileComponents();
   });

   it('creates the super admin through the setup service', async () => {
      const fixture = TestBed.createComponent(Setup);
      const navigate = vi
         .spyOn(TestBed.inject(Router), 'navigateByUrl')
         .mockResolvedValue(true);
      fixture.componentInstance.model.set({
         phone: '۰۹۱۲۱۲۳۴۵۶۷',
         password: 'InitialPassword',
         confirmation: 'InitialPassword'
      });

      await fixture.componentInstance.submit();

      expect(authMock.setup).toHaveBeenCalledWith(
         '09121234567',
         'InitialPassword'
      );
      expect(navigate).toHaveBeenCalledWith(
         '/change-password',
         completedControlForm
      );
   });

   it('does not call the API when password confirmation differs', async () => {
      const fixture = TestBed.createComponent(Setup);
      fixture.componentInstance.model.set({
         phone: '09121234567',
         password: 'InitialPassword',
         confirmation: 'DifferentPassword'
      });

      await fixture.componentInstance.submit();

      expect(authMock.setup).not.toHaveBeenCalled();
      expect(fixture.componentInstance.errorKey()).toBe(
         'control.setup.mismatch'
      );
   });
});
