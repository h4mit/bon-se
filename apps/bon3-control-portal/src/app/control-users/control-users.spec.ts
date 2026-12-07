import { TestBed } from '@angular/core/testing';
import { AdminControlService } from '@bon3/control-client';
import { LocalizationService } from '@bon3/core';
import { of } from 'rxjs';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { ControlUsers } from './control-users';

describe('ControlUsers', () => {
   const api = {
      listControlUsers: vi.fn(() => of([])),
      createControlUser: vi.fn((payload: any) =>
         of({
            id: 'user-1',
            phone: payload.phone,
            role: payload.role,
            active: true,
            mustChangePassword: true
         })
      ),
      updateControlUser: vi.fn(),
      resetControlUserPassword: vi.fn()
   } as unknown as AdminControlService;
   const auth = {
      hasPermission: vi.fn((permission: string) => permission === 'users.read')
   } as unknown as ControlAuthService;
   const i18n = {
      t: (key: string) => key
   } as unknown as LocalizationService;

   beforeEach(async () => {
      vi.clearAllMocks();
      (auth.hasPermission as any).mockImplementation(
         (permission: string) => permission === 'users.read'
      );
      await TestBed.configureTestingModule({
         imports: [ControlUsers],
         providers: [
            { provide: AdminControlService, useValue: api },
            { provide: ControlAuthService, useValue: auth },
            { provide: LocalizationService, useValue: i18n }
         ]
      }).compileComponents();
   });

   it('lets an admin view the list without rendering mutation controls', async () => {
      const fixture = TestBed.createComponent(ControlUsers);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(api.listControlUsers).toHaveBeenCalled();
      expect(fixture.componentInstance.canManage()).toBe(false);
      expect(fixture.nativeElement.querySelector('.create-card')).toBeNull();
   });

   it('lets a super admin create a user without any portal context', async () => {
      (auth.hasPermission as any).mockReturnValue(true);
      const fixture = TestBed.createComponent(ControlUsers);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.componentInstance.createModel.set({
         phone: '09121234567',
         password: 'Temporary123!',
         confirmation: 'Temporary123!',
         role: 'editor'
      });

      const host: HTMLElement = fixture.nativeElement;
      const inputs = Array.from(
         host.querySelectorAll<HTMLInputElement>(
            '.create-card input[autocomplete="new-password"]'
         )
      );
      const eyes = Array.from(
         host.querySelectorAll<HTMLButtonElement>(
            '.create-card button[aria-controls]'
         )
      );
      expect(eyes.map(button => button.getAttribute('aria-controls'))).toEqual(
         inputs.map(field => field.id)
      );
      for (const eye of eyes) eye.click();
      expect(inputs.map(field => field.type)).toEqual(['text', 'text']);

      await fixture.componentInstance.create();

      expect(inputs.map(field => field.type)).toEqual(['password', 'password']);
      expect(api.createControlUser).toHaveBeenCalledTimes(1);
      expect(api.createControlUser).toHaveBeenCalledWith({
         phone: '09121234567',
         password: 'Temporary123!',
         role: 'editor'
      });
      expect(fixture.componentInstance.store.users()).toHaveLength(1);
      expect(fixture.componentInstance.store.successKey()).toBe(
         'control.users.create_success'
      );
   });

   it('rejects mismatched temporary passwords before calling the API', async () => {
      (auth.hasPermission as any).mockReturnValue(true);
      const fixture = TestBed.createComponent(ControlUsers);
      fixture.componentInstance.createModel.set({
         phone: '09121234567',
         password: 'Temporary123!',
         confirmation: 'Different123!',
         role: 'viewer'
      });

      await fixture.componentInstance.create();

      expect(api.createControlUser).not.toHaveBeenCalled();
      expect(fixture.componentInstance.store.errorKey()).toBe(
         'control.users.password_mismatch'
      );
   });
});
