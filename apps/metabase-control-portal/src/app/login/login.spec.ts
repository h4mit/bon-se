import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { LocalizationService } from '@metabase-workspace/meta/core';
import {
   ControlAuthError,
   ControlAuthService
} from '../auth/services/control-auth.service';
import { Login } from './login';
import { ControlPortalSelectionService } from '../services/control-portal-selection.service';

const authMock = {
   login: vi.fn(() => Promise.resolve()),
   profile: signal({
      phone: '09121234567',
      roles: ['admin'],
      permissions: ['pages.read'],
      mustChangePassword: false
   })
} as unknown as ControlAuthService;
const i18nMock = { t: (key: string) => key } as unknown as LocalizationService;

describe('Login', () => {
   beforeEach(async () => {
      vi.clearAllMocks();
      await TestBed.configureTestingModule({
         imports: [Login],
         providers: [
            provideRouter([]),
            { provide: ControlAuthService, useValue: authMock },
            {
               provide: ControlPortalSelectionService,
               useValue: { selectedPortalName: signal('metabank') }
            },
            { provide: LocalizationService, useValue: i18nMock }
         ]
      }).compileComponents();
   });

   it('creates the login page', () => {
      const fixture = TestBed.createComponent(Login);
      expect(fixture.componentInstance).toBeTruthy();
   });

   it('logs in locally and navigates after valid credentials', async () => {
      const fixture = TestBed.createComponent(Login);
      const router = TestBed.inject(Router);
      const navigate = vi
         .spyOn(router, 'navigateByUrl')
         .mockResolvedValue(true);
      fixture.componentInstance.model.set({
         phone: '09121234567',
         password: 'password'
      });
      await fixture.componentInstance.submit();
      expect(authMock.login).toHaveBeenCalledWith('09121234567', 'password');
      expect(navigate).toHaveBeenCalledWith('/dashboard');
      expect(fixture.componentInstance.loading()).toBe(false);
   });

   it('releases loading before router navigation completes', async () => {
      const fixture = TestBed.createComponent(Login);
      const router = TestBed.inject(Router);
      let resolveNavigation: ((value: boolean) => void) | undefined;
      vi.spyOn(router, 'navigateByUrl').mockImplementation(
         () =>
            new Promise<boolean>(resolve => {
               resolveNavigation = resolve;
            })
      );
      fixture.componentInstance.model.set({
         phone: '09121234567',
         password: 'password'
      });

      const submission = fixture.componentInstance.submit();
      await vi.waitFor(() =>
         expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard')
      );

      expect(fixture.componentInstance.loading()).toBe(false);
      resolveNavigation?.(true);
      await submission;
   });

   it('shows localized auth error key after failed login', async () => {
      (authMock.login as any).mockRejectedValueOnce(
         new ControlAuthError('control.login.failed')
      );
      const fixture = TestBed.createComponent(Login);
      fixture.componentInstance.model.set({
         phone: '09121234567',
         password: 'password'
      });
      await fixture.componentInstance.submit();
      expect(fixture.componentInstance.errorKey()).toBe('control.login.failed');
   });
});
