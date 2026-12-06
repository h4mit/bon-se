import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CONTROL_CLIENT_RUNTIME } from '../tokens/control-client-runtime.token';
import { Bon3PageAccessError, Bon3PageService } from './bon3-page.service';
import { PortalMenuService } from './portal-menu.service';
import { ServiceCategoryService } from './service-category.service';

describe('control client channel headers', () => {
   let http: HttpTestingController;

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            {
               provide: CONTROL_CLIENT_RUNTIME,
               useValue: {
                  config: () => ({ tenantId: 'bon3', locale: 'fa' }),
                  channel: () => 'pwa',
                  portalRoute: (path: string) => `/bon3/fa/${path}`
               }
            }
         ]
      });
      http = TestBed.inject(HttpTestingController);
   });

   afterEach(() => http.verify());

   it('sends the generic channel header for rendered pages', () => {
      TestBed.inject(Bon3PageService).rendered('dashboard').subscribe();

      const request = http.expectOne(value =>
         value.url.endsWith('/api/fa/bon3/pages/dashboard/rendered')
      );
      expect(request.request.headers.get('x-bon3-channel')).toBe('pwa');
      expect(request.request.headers.has('x-bon3-dev-channel')).toBe(false);
      request.flush({ data: { schema: { sections: [] } } });
   });

   it('sends the generic channel header for portal menus', () => {
      const menus = TestBed.inject(PortalMenuService);
      menus.listVisible().subscribe();

      const request = http.expectOne(value =>
         value.url.endsWith('/api/fa/bon3/menus')
      );
      expect(request.request.headers.get('x-bon3-channel')).toBe('pwa');
      expect(request.request.headers.has('x-bon3-dev-channel')).toBe(false);
      request.flush({ data: [] });

      menus.refresh();
      http
         .expectOne(value => value.url.endsWith('/api/fa/bon3/menus'))
         .flush({
            data: []
         });
   });

   it('refreshes rendered dashboard data on demand', () => {
      const pages = TestBed.inject(Bon3PageService);
      pages.rendered('dashboard').subscribe();
      http
         .expectOne(value => value.url.includes('/pages/dashboard/rendered'))
         .flush({
            data: { schema: { sections: [] } }
         });

      pages.refresh('dashboard');
      http
         .expectOne(value => value.url.includes('/pages/dashboard/rendered'))
         .flush({
            data: { schema: { sections: [] } }
         });
   });

   it('preserves KYC access errors for route-level handling', () => {
      const error = vi.fn();
      TestBed.inject(Bon3PageService)
         .rendered('verified-service')
         .subscribe({ error });

      http
         .expectOne(value =>
            value.url.includes('/pages/verified-service/rendered')
         )
         .flush(
            { code: 'kyc_required' },
            { status: 403, statusText: 'Forbidden' }
         );

      expect(error).toHaveBeenCalledWith(expect.any(Bon3PageAccessError));
      expect(error.mock.calls[0][0].code).toBe('kyc_required');
   });

   it('preserves a page permission denial for route-level handling', () => {
      const error = vi.fn();
      TestBed.inject(Bon3PageService).rendered('transfer').subscribe({ error });

      http
         .expectOne(value => value.url.includes('/pages/transfer/rendered'))
         .flush(
            { code: 'page_forbidden' },
            { status: 403, statusText: 'Forbidden' }
         );

      expect(error.mock.calls[0][0].code).toBe('page_forbidden');
   });

   it('refreshes service categories on demand', () => {
      const categories = TestBed.inject(ServiceCategoryService);
      categories.listVisible().subscribe();
      http
         .expectOne(value => value.url.includes('/service-category'))
         .flush({
            data: []
         });

      categories.refresh();
      http
         .expectOne(value => value.url.includes('/service-category'))
         .flush({
            data: []
         });
   });
});
