import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import {
   ActivatedRouteSnapshot,
   convertToParamMap,
   Router
} from '@angular/router';
import {
   MetabasePageAccessError,
   MetabasePageService
} from '@metabase-workspace/control/client';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { of, throwError } from 'rxjs';
import { portalPageAccessGuard } from './portal-page-access.guard';

describe('portalPageAccessGuard', () => {
   const pages = { rendered: jest.fn() };
   const router = {
      getCurrentNavigation: jest.fn(() => null),
      parseUrl: jest.fn((url: string) => ({ url }))
   };
   const runtime = {
      portalRoute: jest.fn((path: string) => `/demo/fa/${path}`)
   };

   beforeEach(() => {
      jest.clearAllMocks();
      TestBed.configureTestingModule({
         providers: [
            { provide: MetabasePageService, useValue: pages },
            { provide: RuntimeConfigService, useValue: runtime },
            { provide: Router, useValue: router }
         ]
      });
   });

   it('routes KYC access failures to the dedicated status page', async () => {
      pages.rendered.mockReturnValue(
         throwError(() => new MetabasePageAccessError('kyc_required'))
      );

      await expect(run('verified-service')).resolves.toEqual({
         url: '/demo/fa/kyc-required'
      });
      expect(runtime.portalRoute).toHaveBeenCalledWith('kyc-required');
      expect(router.parseUrl).toHaveBeenCalledWith('/demo/fa/kyc-required');
   });

   it('routes a forbidden KYC level to its own no-access page, not the incomplete-verification one', async () => {
      pages.rendered.mockReturnValue(
         throwError(() => new MetabasePageAccessError('kyc_level_forbidden'))
      );

      await expect(run('registered-only-service')).resolves.toEqual({
         url: '/demo/fa/kyc-level-forbidden'
      });
      expect(runtime.portalRoute).toHaveBeenCalledWith('kyc-level-forbidden');
   });

   it('routes a page the viewer has no permission for to the forbidden page', async () => {
      pages.rendered.mockReturnValue(
         throwError(() => new MetabasePageAccessError('page_forbidden'))
      );

      await expect(run('transfer')).resolves.toEqual({
         url: '/demo/fa/page-forbidden'
      });
   });

   it('routes an expired portal session to login instead of not-found', async () => {
      pages.rendered.mockReturnValue(
         throwError(() => new HttpErrorResponse({ status: 401 }))
      );

      await expect(run('bnpl')).resolves.toEqual({
         url: '/demo/fa/login'
      });
      expect(runtime.portalRoute).toHaveBeenCalledWith('login');
      expect(router.parseUrl).toHaveBeenCalledWith('/demo/fa/login');
   });

   it('allows a rendered portal page', async () => {
      pages.rendered.mockReturnValue(of({ schema: { sections: [] } }));

      await expect(run('personality-question')).resolves.toBe(true);
      expect(pages.rendered).toHaveBeenCalledWith(
         'personality-question',
         false
      );
   });

   it('routes an empty KYC-filtered page to the incomplete-verification page', async () => {
      pages.rendered.mockReturnValue(
         of({
            schema: { sections: [], actionBar: null },
            kyc: { enabled: true, verified: false, level: null }
         })
      );

      await expect(run('internet')).resolves.toEqual({
         url: '/demo/fa/kyc-required'
      });
      expect(runtime.portalRoute).toHaveBeenCalledWith('kyc-required');
   });

   it('allows an empty KYC-filtered draft preview', async () => {
      router.getCurrentNavigation.mockReturnValueOnce({
         extractedUrl: { queryParams: { preview: 'true' } }
      });
      pages.rendered.mockReturnValue(
         of({
            schema: { sections: [], actionBar: null },
            kyc: { enabled: true, verified: false, level: null }
         })
      );

      await expect(run('internet')).resolves.toBe(true);
      expect(pages.rendered).toHaveBeenCalledWith('internet', true);
   });

   it('leaves guarded portal routes when the page is unavailable', async () => {
      pages.rendered.mockReturnValue(of(null));

      await expect(run('personality-question')).resolves.toEqual({
         url: '/not-found'
      });
      expect(router.parseUrl).toHaveBeenCalledWith('/not-found');
   });

   function run(pagePath: string) {
      const route = {
         paramMap: convertToParamMap({ pagePath })
      } as ActivatedRouteSnapshot;
      return TestBed.runInInjectionContext(() =>
         portalPageAccessGuard(route, {} as never)
      );
   }
});
