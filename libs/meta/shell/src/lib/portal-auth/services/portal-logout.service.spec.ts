import { provideHttpClient, withXhr } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
   SKIP_AUTH,
   SKIP_ERROR_TOAST,
   SKIP_PORTAL_CONTEXT,
   SKIP_SUCCESS_TOAST
} from '@metabase-workspace/meta/core';
import { PortalLogoutService } from './portal-logout.service';

describe('PortalLogoutService', () => {
   let http: HttpTestingController;
   let service: PortalLogoutService;

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [provideHttpClient(withXhr()), provideHttpClientTesting()]
      });
      http = TestBed.inject(HttpTestingController);
      service = TestBed.inject(PortalLogoutService);
   });

   afterEach(() => http.verify());

   it('signs out without portal context or user-facing toasts', async () => {
      const promise = service.run();
      const request = http.expectOne('/api/auth/logout');

      expect(request.request.context.get(SKIP_AUTH)).toBe(true);
      expect(request.request.context.get(SKIP_ERROR_TOAST)).toBe(true);
      expect(request.request.context.get(SKIP_PORTAL_CONTEXT)).toBe(true);
      expect(request.request.context.get(SKIP_SUCCESS_TOAST)).toBe(true);
      request.flush({ ok: true });

      await expect(promise).resolves.toBeUndefined();
   });

   it('stops waiting when the logout endpoint is unavailable', async () => {
      jest.useFakeTimers();
      try {
         const promise = service.run();
         const request = http.expectOne('/api/auth/logout');

         await jest.advanceTimersByTimeAsync(10000);

         await expect(promise).resolves.toBeUndefined();
         expect(request.cancelled).toBe(true);
      } finally {
         jest.useRealTimers();
      }
   });
});
