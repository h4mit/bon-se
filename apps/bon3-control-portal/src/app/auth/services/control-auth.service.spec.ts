import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '@bon3/core';
import { ControlAuthService } from './control-auth.service';

describe('ControlAuthService', () => {
   let service: ControlAuthService;
   let http: HttpTestingController;

   beforeEach(() => {
      localStorage.clear();
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideRouter([]),
            {
               provide: AuthService,
               useValue: { logout: vi.fn() }
            }
         ]
      });
      service = TestBed.inject(ControlAuthService);
      http = TestBed.inject(HttpTestingController);
   });

   afterEach(() => http.verify());

   it('sends login through the same-origin API with credentials', async () => {
      const login = service.login('09120000000', 'test-password');
      const request = http.expectOne('/api/auth/control/login');
      expect(request.request.withCredentials).toBe(true);
      expect(request.request.body).toEqual({
         phone: '09120000000',
         password: 'test-password'
      });
      request.flush({
         phone: '09120000000',
         roles: ['owner'],
         permissions: ['admin.manage'],
         mustChangePassword: false
      });
      await expect(login).resolves.toBeUndefined();
   });

   it('reports an incorrect current password only when changing it', async () => {
      const status = { status: 401, statusText: 'Unauthorized' };
      const rejection = { code: 'control_password_invalid' };

      const change = service.changePassword(
         'old-password',
         'new-test-password'
      );
      http
         .expectOne({ method: 'PUT', url: '/api/auth/control/password' })
         .flush(rejection, status);
      await expect(change).rejects.toMatchObject({
         i18nKey: 'control.password.current_invalid'
      });

      const login = service.login('09120000000', 'test-password');
      http
         .expectOne({ method: 'POST', url: '/api/auth/control/login' })
         .flush(rejection, status);
      await expect(login).rejects.toMatchObject({
         i18nKey: 'control.login.failed'
      });
   });

   it('sends CSRF and applies the profile returned after a password change', async () => {
      document.cookie = 'b3_csrf=test%3Dtoken';
      try {
         const change = service.changePassword(
            'old-password',
            'new-test-password'
         );
         const request = http.expectOne('/api/auth/control/password');
         expect(request.request.withCredentials).toBe(true);
         expect(request.request.headers.get('x-csrf-token')).toBe('test=token');
         request.flush({
            data: {
               phone: '09120000000',
               roles: ['owner'],
               permissions: [],
               mustChangePassword: false
            }
         });
         await change;
         expect(service.profile()?.mustChangePassword).toBe(false);
         await expect(service.ensureSession()).resolves.toBe(true);
      } finally {
         document.cookie = 'b3_csrf=; Max-Age=0';
      }
   });

   it('shares one /control/me request between concurrent guards', async () => {
      const first = service.ensureSession();
      const second = service.ensureSession();
      const requests = http.match(request =>
         request.url.endsWith('/api/auth/control/me')
      );

      expect(requests).toHaveLength(1);
      expect(requests[0]?.request.withCredentials).toBe(true);
      requests[0]?.flush({
         phone: '09120000000',
         roles: ['owner'],
         permissions: ['admin.manage'],
         mustChangePassword: false
      });

      await expect(first).resolves.toBe(true);
      await expect(second).resolves.toBe(true);
   });

   it('uses the validated session for later navigations without calling me again', async () => {
      const first = service.ensureSession();
      http
         .expectOne(request => request.url.endsWith('/api/auth/control/me'))
         .flush({
            phone: '09120000000',
            roles: ['owner'],
            permissions: ['admin.manage'],
            mustChangePassword: false
         });
      await expect(first).resolves.toBe(true);

      await expect(service.ensureSession()).resolves.toBe(true);
      http.expectNone(request => request.url.endsWith('/api/auth/control/me'));
   });

   it('does not create a request loop after the session is rejected', async () => {
      const first = service.ensureSession();
      http
         .expectOne(request => request.url.endsWith('/api/auth/control/me'))
         .flush(
            { code: 'unauthorized' },
            { status: 401, statusText: 'Unauthorized' }
         );
      await expect(first).resolves.toBe(false);

      await expect(service.ensureSession()).resolves.toBe(false);
      http.expectNone(request => request.url.endsWith('/api/auth/control/me'));
   });
});
