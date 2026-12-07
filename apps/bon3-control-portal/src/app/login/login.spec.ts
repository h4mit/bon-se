import { completedControlForm } from '../auth/utils/control-auth-navigation';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { LocalizationService } from '@bon3/core';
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
               useValue: { selectedPortalName: signal('bon3') }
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
      expect(navigate).toHaveBeenCalledWith('/dashboard', completedControlForm);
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
         expect(router.navigateByUrl).toHaveBeenCalledWith(
            '/dashboard',
            completedControlForm
         )
      );

      expect(fixture.componentInstance.loading()).toBe(false);
      resolveNavigation?.(true);
      await submission;
   });

   it('reveals and masks the same native password input without submitting', async () => {
      const fixture = TestBed.createComponent(Login);
      await fixture.whenStable();
      const host: HTMLElement = fixture.nativeElement;
      const field = host.querySelector<HTMLInputElement>('#login-password')!;
      const toggle = host.querySelector<HTMLButtonElement>(
         'mcp-password-input button'
      )!;
      field.value = 'example-password';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      toggle.click();
      await fixture.whenStable();
      expect(field.type).toBe('text');
      expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(field.autocomplete).toBe('current-password');
      toggle.click();
      await fixture.whenStable();
      expect(field.type).toBe('password');
      expect(field.value).toBe('example-password');
      expect(host.querySelector('#login-password')).toBe(field);
      expect(authMock.login).not.toHaveBeenCalled();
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
      await fixture.whenStable();
      const host: HTMLElement = fixture.nativeElement;
      const field = host.querySelector<HTMLInputElement>('#login-password')!;
      expect(host.querySelector('[role="alert"]')?.textContent).toContain(
         'control.auth.invalid_credentials'
      );
      expect(field.getAttribute('aria-describedby')).toBe('login-error');
      field.value = 'corrected-password';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();
      expect(host.querySelector('[role="alert"]')).toBeNull();
      expect(field.hasAttribute('aria-describedby')).toBe(false);
   });
});
