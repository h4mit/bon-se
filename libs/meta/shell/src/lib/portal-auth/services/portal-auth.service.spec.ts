import { CONTROL_CLIENT_RUNTIME } from '@metabase-workspace/control/client';
import { provideHttpClient, withXhr } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
   RuntimeConfigService,
   SKIP_AUTH,
   SKIP_ERROR_TOAST,
   SKIP_SUCCESS_TOAST
} from '@metabase-workspace/meta/core';
import {
   MetabasePageService,
   PortalMenuService,
   ServiceCategoryService
} from '@metabase-workspace/control/client';
import { PortalAuthService } from './portal-auth.service';

describe('PortalAuthService contract', () => {
   let service: PortalAuthService;
   let http: HttpTestingController;

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [
            {
               provide: CONTROL_CLIENT_RUNTIME,
               useExisting: RuntimeConfigService
            },
            provideHttpClient(withXhr()),
            provideHttpClientTesting(),
            provideRouter([])
         ]
      });
      service = TestBed.inject(PortalAuthService);
      http = TestBed.inject(HttpTestingController);
   });

   afterEach(() => {
      document.cookie =
         'mb_csrf=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      http.verify();
   });

   it('sends username in the login request', async () => {
      const promise = service.start('metati_child', 'StrongPass123!');
      const request = http.expectOne('/api/auth/portal/start');

      expect(request.request.body).toEqual({
         username: 'metati_child',
         password: 'StrongPass123!'
      });
      request.flush({ expiresIn: 120, otpLength: 5 });
      await promise;
      expect(service.challenge()?.username).toBe('metati_child');
   });

   it('keeps username in the portal registration body', async () => {
      const input = {
         username: 'metati_child',
         phone: '09124587573',
         nationalCode: '0023309628',
         password: 'StrongPass123!',
         passwordConfirmation: 'StrongPass123!'
      };
      const promise = service.startRegistration(input);
      const request = http.expectOne('/api/auth/portal/register');

      expect(request.request.body).toEqual(input);
      request.flush({ expiresIn: 120, otpLength: 5 });
      await promise;
      expect(service.registration()?.username).toBe('metati_child');
   });

   it('reuses the loaded profile across onboarding navigation', async () => {
      const firstNavigation = service.ensureSession(10);
      const request = http.expectOne('/api/auth/portal/me');
      request.flush({ phone: '09124587573', attributes: {} });

      await expect(firstNavigation).resolves.toBe(true);
      await expect(service.ensureSession(11)).resolves.toBe(true);
      http.expectNone('/api/auth/portal/me');
   });

   it('refreshes KYC on dashboard return and deduplicates the same navigation', async () => {
      const initial = service.ensureSession(20);
      http
         .expectOne('/api/auth/portal/me')
         .flush({ phone: '09124587573', kyc_level: 'registered' });
      await initial;
      await expect(service.refreshSession(20)).resolves.toBe(true);
      http.expectNone('/api/auth/portal/me');

      const updated = service.refreshSession(21);
      expect(service.refreshSession(21)).toBe(updated);
      expect(service.profile()?.kyc_level).toBe('registered');
      http
         .expectOne('/api/auth/portal/me')
         .flush({ phone: '09124587573', kyc_level: 'verified' });
      await expect(updated).resolves.toBe(true);
      expect(service.profile()?.kyc_level).toBe('verified');
   });

   it('clears stale authorization when the profile refresh is unavailable', async () => {
      const initial = service.ensureSession(30);
      http
         .expectOne('/api/auth/portal/me')
         .flush({ phone: '09124587573', kyc_level: 'registered' });
      await initial;
      const updated = service.refreshSession(31);
      http
         .expectOne('/api/auth/portal/me')
         .flush({}, { status: 503, statusText: 'Unavailable' });
      await expect(updated).resolves.toBe(false);
      expect(service.profile()).toBeNull();
      // A transport/server failure just means "not logged in" - the
      // session-unavailable page is reserved for incomplete profile data.
      expect(service.sessionUnavailable()).toBe(false);
   });

   it('bounds an unresponsive profile request and allows a fresh retry', async () => {
      jest.useFakeTimers();
      try {
         const pending = service.ensureSession(40);
         const request = http.expectOne('/api/auth/portal/me');
         await jest.advanceTimersByTimeAsync(10000);
         await expect(pending).resolves.toBe(false);
         expect(request.cancelled).toBe(true);
         expect(service.sessionUnavailable()).toBe(false);
         const retry = service.ensureSession(41);
         http
            .expectOne('/api/auth/portal/me')
            .flush({ phone: '09124587573', kyc_level: 'verified' });
         await expect(retry).resolves.toBe(true);
         expect(service.sessionUnavailable()).toBe(false);
      } finally {
         jest.useRealTimers();
      }
   });

   it('does not refresh a visitor who has no session', async () => {
      const session = service.ensureSession(13);
      http
         .expectOne('/api/auth/portal/me')
         .flush(
            { code: 'missing_token' },
            { status: 401, statusText: 'Unauthorized' }
         );

      await expect(session).resolves.toBe(false);
      http.expectNone('/api/auth/portal/refresh');
      expect(service.profile()).toBeNull();
   });

   it('treats the first anonymous session check as silent control flow', async () => {
      document.cookie = 'mb_csrf=test-token; path=/';
      const session = service.ensureSession(12);
      const me = http.expectOne('/api/auth/portal/me');
      expect(me.request.context.get(SKIP_AUTH)).toBe(true);
      expect(me.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
      me.flush(
         { code: 'missing_token' },
         { status: 401, statusText: 'Unauthorized' }
      );
      await new Promise(resolve => setTimeout(resolve));

      const refresh = http.expectOne('/api/auth/portal/refresh');
      expect(refresh.request.context.get(SKIP_AUTH)).toBe(true);
      expect(refresh.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
      // A silent background refresh must not toast "operation succeeded".
      expect(refresh.request.context.get(SKIP_SUCCESS_TOAST)).toBe(true);
      refresh.flush(
         { code: 'invalid_session' },
         { status: 401, statusText: 'Unauthorized' }
      );

      await expect(session).resolves.toBe(false);
   });

   describe('session changes made by the auth widget', () => {
      const setSessionCookie = (value: string | null) => {
         document.cookie = value
            ? `mb_csrf=${value}; path=/`
            : 'mb_csrf=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      };
      const flushMe = async (kycLevel: 'registered' | 'verified') => {
         http
            .expectOne('/api/auth/portal/me')
            .flush({ data: { phone: '09120000000', kyc_level: kycLevel } });
         await new Promise(resolve => setTimeout(resolve));
      };
      let refreshes: jest.Mock;

      beforeEach(() => {
         refreshes = jest.fn();
         jest
            .spyOn(TestBed.inject(MetabasePageService), 'refresh')
            .mockImplementation(() => refreshes('pages'));
         jest
            .spyOn(TestBed.inject(PortalMenuService), 'refresh')
            .mockImplementation(() => refreshes('menu'));
         jest
            .spyOn(TestBed.inject(ServiceCategoryService), 'refresh')
            .mockImplementation(() => refreshes('services'));
      });

      afterEach(() => setSessionCookie(null));

      it('stays anonymous without a request when no session cookie exists', async () => {
         setSessionCookie(null);

         await service.syncSession(1);

         http.expectNone('/api/auth/portal/me');
         expect(service.profile()).toBeNull();
         expect(TestBed.inject(RuntimeConfigService).viewer()).toBe(
            'anonymous'
         );
         expect(refreshes).not.toHaveBeenCalled();
      });

      it('loads the profile once after sign-in and refreshes per-user data', async () => {
         await service.syncSession(1);
         setSessionCookie('session-a');

         const sync = service.syncSession(2);
         await flushMe('registered');
         await sync;

         expect(service.profile()?.phone).toBe('09120000000');
         expect(TestBed.inject(RuntimeConfigService).viewer()).toContain(
            ':registered:'
         );
         expect(refreshes.mock.calls.flat().sort()).toEqual([
            'menu',
            'pages',
            'services'
         ]);

         refreshes.mockClear();
         await service.syncSession(3);
         http.expectNone('/api/auth/portal/me');
         expect(refreshes).not.toHaveBeenCalled();
      });

      it('publishes the profile widget permissions for widgets', async () => {
         setSessionCookie('session-a');
         const sync = service.syncSession(1);
         http.expectOne('/api/auth/portal/me').flush({
            data: {
               phone: '09120000000',
               kyc_level: 'verified',
               permissions: {
                  widget: { 'metabank-widget-loan': ['VIEW', 3] },
                  page: { 'metabank-page-dashboard': ['VIEW'] }
               }
            }
         });
         await new Promise(resolve => setTimeout(resolve));
         await sync;
         const runtime = TestBed.inject(RuntimeConfigService);

         expect(runtime.widgetPermissions()).toEqual({
            'metabank-widget-loan': ['VIEW']
         });

         setSessionCookie(null);
         await service.syncSession(2);
         expect(runtime.widgetPermissions()).toEqual({});
      });

      it('drops the profile without a request after sign-out', async () => {
         setSessionCookie('session-a');
         const sync = service.syncSession(1);
         await flushMe('verified');
         await sync;
         refreshes.mockClear();

         setSessionCookie(null);
         await service.syncSession(2);

         http.expectNone('/api/auth/portal/me');
         expect(service.profile()).toBeNull();
         expect(TestBed.inject(RuntimeConfigService).viewer()).toBe(
            'anonymous'
         );
         expect(refreshes).toHaveBeenCalledTimes(3);
      });

      it('confirms a session with the BFF even when the profile is cached', async () => {
         setSessionCookie('session-a');
         const first = service.syncSession(1);
         await flushMe('verified');
         await first;

         const verified = service.hasVerifiedSession(2);
         http
            .expectOne('/api/auth/portal/me')
            .flush(null, { status: 403, statusText: 'Forbidden' });

         await expect(verified).resolves.toBe(false);
         expect(service.profile()).toBeNull();
      });

      it('answers no session without a request when no session cookie exists', async () => {
         setSessionCookie(null);

         await expect(service.hasVerifiedSession(1)).resolves.toBe(false);
         http.expectNone('/api/auth/portal/me');
      });

      it('treats a KYC upgrade as a different viewer', async () => {
         setSessionCookie('session-a');
         const first = service.refreshSession(1);
         await flushMe('registered');
         await first;
         refreshes.mockClear();

         const second = service.refreshSession(2);
         await flushMe('verified');
         await second;

         expect(TestBed.inject(RuntimeConfigService).viewer()).toContain(
            ':verified:'
         );
         expect(refreshes).toHaveBeenCalledTimes(3);
      });
   });
});
