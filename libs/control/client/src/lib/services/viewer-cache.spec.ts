import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CONTROL_CLIENT_RUNTIME } from '../tokens/control-client-runtime.token';
import { PortalMenuService } from './portal-menu.service';
import { ServiceCategoryService } from './service-category.service';

describe('per-viewer caches', () => {
   let http: HttpTestingController;
   let viewer = 'anonymous';

   beforeEach(() => {
      viewer = 'anonymous';
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            {
               provide: CONTROL_CLIENT_RUNTIME,
               useValue: {
                  config: () => ({ tenantId: 'metabank', locale: 'fa' }),
                  channel: () => 'web',
                  portalRoute: (path: string) => `/metabank/fa/${path}`,
                  viewer: () => viewer
               }
            }
         ]
      });
      http = TestBed.inject(HttpTestingController);
   });

   afterEach(() => http.verify());

   it('never serves the anonymous service catalog to a signed-in viewer', async () => {
      const services = TestBed.inject(ServiceCategoryService);
      const anonymous = firstValueFrom(services.listVisible());
      http
         .expectOne(value =>
            value.url.endsWith('/portal/metabank/service-category')
         )
         .flush({ data: [] });
      expect(await anonymous).toEqual([]);

      // Same viewer: cached, no request.
      await firstValueFrom(services.listVisible());
      http.expectNone(value =>
         value.url.endsWith('/portal/metabank/service-category')
      );

      viewer = 'user:0912:verified::';
      const signedIn = firstValueFrom(services.listVisible());
      http
         .expectOne(value =>
            value.url.endsWith('/portal/metabank/service-category')
         )
         .flush({
            data: [
               {
                  key: 'cards',
                  icon: '',
                  labelFa: 'کارت',
                  order: 1,
                  services: []
               }
            ]
         });
      expect((await signedIn).map(category => category.key)).toEqual(['cards']);
   });

   it('refetches the portal menu when the viewer changes', async () => {
      const menus = TestBed.inject(PortalMenuService);
      const anonymous = firstValueFrom(menus.listVisible());
      http
         .expectOne(value => value.url.endsWith('/api/fa/metabank/menus'))
         .flush({ data: [] });
      await anonymous;

      viewer = 'user:0912:registered::';
      const signedIn = firstValueFrom(menus.listVisible());
      http
         .expectOne(value => value.url.endsWith('/api/fa/metabank/menus'))
         .flush({ data: [] });
      await signedIn;
   });

   it('does not keep a failed service catalog for later callers', async () => {
      const services = TestBed.inject(ServiceCategoryService);
      const failed = firstValueFrom(services.listVisible());
      const url = (value: { url: string }) =>
         value.url.endsWith('/portal/metabank/service-category');
      http.expectOne(url).flush(null, { status: 503, statusText: 'down' });
      await new Promise(resolve => setTimeout(resolve, 300));
      http.expectOne(url).flush(null, { status: 503, statusText: 'down' });
      expect(await failed).toEqual([]);

      const recovered = firstValueFrom(services.listVisible());
      http.expectOne(url).flush({
         data: [
            { key: 'cards', icon: '', labelFa: 'کارت', order: 1, services: [] }
         ]
      });
      expect((await recovered).map(category => category.key)).toEqual([
         'cards'
      ]);
   });
});
