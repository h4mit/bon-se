import { Location } from '@angular/common';
import {
   HttpContext,
   HttpErrorResponse,
   HttpRequest
} from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
   RuntimeConfigService,
   SKIP_AUTH,
   SKIP_ERROR_TOAST
} from '@metabase-workspace/meta/core';
import { firstValueFrom, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
   portalErrorNavigationInterceptor,
   resolvePortalErrorRedirect,
   shouldNavigateBack
} from './portal-error-navigation.interceptor';

const runtime = {
   portalRoute: (path: string) => `/my-portal/fa/${path}`
};

describe('resolvePortalErrorRedirect', () => {
   it('redirects a silent 401 to login and replaces browser history', async () => {
      const router = {
         url: '/my-portal/fa/dashboard',
         navigateByUrl: vi.fn().mockResolvedValue(true)
      };
      TestBed.configureTestingModule({
         providers: [
            { provide: Router, useValue: router },
            { provide: Location, useValue: { back: vi.fn() } },
            { provide: RuntimeConfigService, useValue: runtime }
         ]
      });
      const request = new HttpRequest('GET', '/api/auth/portal/me', {
         context: new HttpContext().set(SKIP_ERROR_TOAST, true)
      });
      const response = firstValueFrom(
         TestBed.runInInjectionContext(() =>
            portalErrorNavigationInterceptor(request, () =>
               throwError(() => new HttpErrorResponse({ status: 401 }))
            )
         )
      );

      await expect(response).rejects.toMatchObject({ status: 401 });
      expect(router.navigateByUrl).toHaveBeenCalledWith('/my-portal/fa/login', {
         replaceUrl: true
      });
   });

   it('lets the auth guard finish silent session recovery before redirecting', async () => {
      const router = {
         url: '/my-portal/fa/dashboard',
         navigateByUrl: vi.fn().mockResolvedValue(true)
      };
      TestBed.configureTestingModule({
         providers: [
            { provide: Router, useValue: router },
            { provide: Location, useValue: { back: vi.fn() } },
            { provide: RuntimeConfigService, useValue: runtime }
         ]
      });
      const request = new HttpRequest('GET', '/api/auth/portal/me', {
         context: new HttpContext()
            .set(SKIP_AUTH, true)
            .set(SKIP_ERROR_TOAST, true)
      });
      const response = firstValueFrom(
         TestBed.runInInjectionContext(() =>
            portalErrorNavigationInterceptor(request, () =>
               throwError(() => new HttpErrorResponse({ status: 401 }))
            )
         )
      );

      await expect(response).rejects.toMatchObject({ status: 401 });
      expect(router.navigateByUrl).not.toHaveBeenCalled();
   });

   it.each([400, 404, 422])('navigates back for status %s', status => {
      expect(shouldNavigateBack(status)).toBe(true);
   });

   it.each([0, 401, 403, 409, 500])(
      'does not navigate back for status %s',
      status => {
         expect(shouldNavigateBack(status)).toBe(false);
      }
   );

   it('redirects 401 responses to the current portal login', () => {
      expect(
         resolvePortalErrorRedirect(401, '/my-portal/fa/profile', runtime)
      ).toBe('/my-portal/fa/login');
   });

   it('does not redirect a 401 response while already on an auth page', () => {
      expect(
         resolvePortalErrorRedirect(401, '/my-portal/fa/login', runtime)
      ).toBeNull();
   });

   it.each([0, 500, 503])(
      'does not let a widget failure replace the current route for status %s',
      status => {
         expect(
            resolvePortalErrorRedirect(
               status,
               '/my-portal/fa/transfers?source=menu',
               runtime
            )
         ).toBeNull();
      }
   );

   it('does not redirect handled errors to a fixed route', () => {
      expect(
         resolvePortalErrorRedirect(422, '/my-portal/fa/transfers', runtime)
      ).toBeNull();
   });

   it('does not redirect unexpected failures from dashboard or auth pages', () => {
      expect(
         resolvePortalErrorRedirect(500, '/my-portal/fa/dashboard/', runtime)
      ).toBeNull();
      expect(
         resolvePortalErrorRedirect(500, '/my-portal/fa/register', runtime)
      ).toBeNull();
   });
});
