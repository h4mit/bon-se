import {
   provideHttpClient,
   withInterceptors,
   HttpClient
} from '@angular/common/http';
import {
   provideHttpClientTesting,
   HttpTestingController
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Location } from '@angular/common';
import {
   AUTH_API_BASE,
   AUTH_REFRESH_WITH_COOKIE,
   AuthService,
   authInterceptor,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';
import { portalErrorNavigationInterceptor } from './interceptors/portal-error-navigation.interceptor';

describe('portal in-app session expiry', () => {
   let http: HttpTestingController;
   const router = {
      url: '/partner/en/transfers',
      navigateByUrl: vi.fn().mockResolvedValue(true)
   };
   beforeEach(() => {
      router.navigateByUrl.mockClear();
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(
               withInterceptors([
                  portalErrorNavigationInterceptor,
                  authInterceptor
               ])
            ),
            provideHttpClientTesting(),
            { provide: Router, useValue: router },
            { provide: Location, useValue: { back: vi.fn() } },
            {
               provide: RuntimeConfigService,
               useValue: {
                  portalRoute: (path: string) => `/partner/en/${path}`
               }
            },
            { provide: AUTH_API_BASE, useValue: '/api/auth/portal' },
            { provide: AUTH_REFRESH_WITH_COOKIE, useValue: true }
         ]
      });
      http = TestBed.inject(HttpTestingController);
      document.cookie = 'mb_csrf=test-token; path=/';
   });
   afterEach(() => {
      document.cookie =
         'mb_csrf=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      http.verify();
   });

   it('keeps the original 401 without refreshing a visitor who has no session', async () => {
      document.cookie =
         'mb_csrf=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      const result = firstValueFrom(
         TestBed.inject(HttpClient).get('/api/transfers')
      );
      const assertion = expect(result).rejects.toMatchObject({ status: 401 });
      http
         .expectOne('/api/transfers')
         .flush(
            { code: 'missing_token' },
            { status: 401, statusText: 'Unauthorized' }
         );

      await assertion;
      http.expectNone('/api/auth/portal/refresh');
   });

   it.each([401, 403])(
      'redirects the original in-app 401 when refresh is rejected with %s',
      async status => {
         const result = firstValueFrom(
            TestBed.inject(HttpClient).get('/api/transfers')
         );
         const assertion = expect(result).rejects.toMatchObject({
            status: 401
         });
         http
            .expectOne('/api/transfers')
            .flush(
               { code: 'token_expired' },
               { status: 401, statusText: 'Unauthorized' }
            );
         http
            .expectOne('/api/auth/portal/refresh')
            .flush(
               { code: status === 403 ? 'csrf_invalid' : 'missing_session' },
               { status, statusText: 'Rejected' }
            );
         await assertion;
         expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
         expect(router.navigateByUrl).toHaveBeenCalledWith(
            '/partner/en/login',
            { replaceUrl: true }
         );
         expect(TestBed.inject(AuthService).isAuthenticated()).toBe(false);
      }
   );

   it('retries after cookie-only refresh success without expecting browser tokens', async () => {
      const result = firstValueFrom(
         TestBed.inject(HttpClient).get('/api/transfers')
      );
      http
         .expectOne('/api/transfers')
         .flush({}, { status: 401, statusText: 'Unauthorized' });
      const refresh = http.expectOne('/api/auth/portal/refresh');
      expect(refresh.request.withCredentials).toBe(true);
      expect(refresh.request.body).toEqual({});
      refresh.flush({ ok: true });
      const retry = http.expectOne('/api/transfers');
      expect(retry.request.headers.has('Authorization')).toBe(false);
      retry.flush({ items: [] });
      await expect(result).resolves.toEqual({ items: [] });
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      expect(TestBed.inject(AuthService).getAccessToken()).toBeNull();
   });

   it('does not loop refresh when the retried request is still unauthorized', async () => {
      const result = firstValueFrom(
         TestBed.inject(HttpClient).get('/api/transfers')
      );
      const assertion = expect(result).rejects.toMatchObject({ status: 401 });
      http
         .expectOne('/api/transfers')
         .flush({}, { status: 401, statusText: 'Unauthorized' });
      http.expectOne('/api/auth/portal/refresh').flush({ ok: true });
      http
         .expectOne('/api/transfers')
         .flush({}, { status: 401, statusText: 'Unauthorized' });
      await assertion;
      expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
   });

   it('preserves a transient refresh failure without redirecting to login', async () => {
      const result = firstValueFrom(
         TestBed.inject(HttpClient).get('/api/transfers')
      );
      const assertion = expect(result).rejects.toMatchObject({ status: 503 });
      http
         .expectOne('/api/transfers')
         .flush({}, { status: 401, statusText: 'Unauthorized' });
      http
         .expectOne('/api/auth/portal/refresh')
         .flush({}, { status: 503, statusText: 'Unavailable' });
      await assertion;
      expect(router.navigateByUrl).not.toHaveBeenCalled();
   });
});
