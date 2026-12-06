import { bon3ControlInterceptor } from '../../api/interceptors/bon3-control.interceptor';
import { loadingInterceptor } from '../../loading/interceptors/loading.interceptor';
import { DOCUMENT } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RuntimeConfigService } from './runtime-config';
import { RESOLVE_PORTAL_RUNTIME_CONTEXT } from '../tokens/resolve-portal-runtime-context.token';
import type { RuntimeConfig } from '../types/runtime-config.types';

/** A deployment's runtime configuration, as /config/runtime-config.json. */
const runtimeConfig: RuntimeConfig = {
   tenantId: 'bon3',
   locale: 'fa',
   theme: 'default',
   settings: { currencyBase: 'irr', fontScale: 'md', fontFamily: 'yekan-bakh' },
   features: { dashboard: { enabled: true } }
};

describe('RuntimeConfigService domain bootstrap', () => {
   let http: HttpTestingController;

   afterEach(() => {
      http.verify();
      TestBed.resetTestingModule();
   });

   it('resolves the root route from the request domain', async () => {
      const service = configure('partner.example.test', '/');

      const initialization = service.initializeRouteContext();
      http.expectOne('/config/runtime-config.json').flush(runtimeConfig);
      await new Promise(resolve => setTimeout(resolve));
      const request = http.expectOne('/api/portal/domain-context');
      expect(request.request.headers.get('X-Accept-Language')).toBe('fa');
      expect(request.request.headers.has('X-Bon3-Portal')).toBe(false);
      request.flush({
         success: true,
         data: { portalName: 'bon3-partner', locale: 'fa' }
      });

      await initialization;
      expect(service.portalRoute('dashboard')).toBe(
         '/bon3-partner/fa/dashboard'
      );
   });

   it('fails closed when the request domain is not assigned', async () => {
      const service = configure('unknown.example', '/');

      const initialization = service.initializeRouteContext();
      http.expectOne('/config/runtime-config.json').flush(runtimeConfig);
      await new Promise(resolve => setTimeout(resolve));
      http
         .expectOne(request =>
            request.url.endsWith('/api/portal/domain-context')
         )
         .flush(
            { code: 'portal_domain_not_found' },
            { status: 404, statusText: 'Not Found' }
         );

      await initialization;
      expect(service.portalRoute('dashboard')).toBe('/not-found');
   });

   it('has no configuration of its own before the deployment provides it', () => {
      const service = configure('portal.example', '/');

      expect(() => service.config()).toThrow(
         'Runtime configuration is not loaded yet'
      );
   });

   it('refuses a malformed deployment configuration', async () => {
      const service = configure('portal.example', '/bon3-partner/fa/login');

      const initialization = service.initializeRouteContext();
      http
         .expectOne('/config/runtime-config.json')
         .flush({ ...runtimeConfig, locale: 'de', features: undefined });

      await expect(initialization).rejects.toThrow(
         'Invalid /config/runtime-config.json: locale, features'
      );
   });

   it('propagates domain lookup outages instead of hiding them as an unknown portal', async () => {
      const service = configure('portal.example', '/');
      const initialization = service.initializeRouteContext();
      http.expectOne('/config/runtime-config.json').flush(runtimeConfig);
      await new Promise(resolve => setTimeout(resolve));
      http
         .expectOne('/api/portal/domain-context')
         .flush({}, { status: 503, statusText: 'Service Unavailable' });
      await expect(initialization).rejects.toMatchObject({ status: 503 });
   });

   it('propagates required portal config failures', async () => {
      const service = configure('portal.example', '/bon3-partner/fa/dashboard');
      const loading = service.load();
      http.expectOne('/config/runtime-config.json').flush(runtimeConfig);
      await new Promise(resolve => setTimeout(resolve));
      http
         .expectOne('/api/fa/bon3-partner/config')
         .flush({}, { status: 503, statusText: 'Service Unavailable' });
      await expect(loading).rejects.toMatchObject({ status: 503 });
   });

   it('keeps an explicit portal route without resolving the domain again', async () => {
      const service = configure(
         'partner.example.test',
         '/bon3-partner/fa/login'
      );

      const initialization = service.initializeRouteContext();
      http.expectOne('/config/runtime-config.json').flush(runtimeConfig);
      await initialization;

      expect(service.portalRoute('dashboard')).toBe(
         '/bon3-partner/fa/dashboard'
      );
      http.expectNone(request =>
         request.url.endsWith('/api/portal/domain-context')
      );
   });

   it('loads static control-plane config without resolving a portal', async () => {
      const service = configure('bon3-control.example.test', '/login', false);
      const staticConfig = {
         ...runtimeConfig,
         tenantId: 'bon3-control'
      };

      const loading = service.load();
      http.expectOne('/config/runtime-config.json').flush(staticConfig);
      await loading;

      expect(service.config().tenantId).toBe('bon3-control');
      http.expectNone(request =>
         request.url.endsWith('/api/portal/domain-context')
      );
      http.expectNone('/api/fa/bon3-control/config');
   });

   function configure(
      hostname: string,
      pathname: string,
      resolvePortalContext = true
   ): RuntimeConfigService {
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(
               withInterceptors([loadingInterceptor, bon3ControlInterceptor])
            ),
            provideHttpClientTesting(),
            {
               provide: DOCUMENT,
               useValue: {
                  documentElement: document.documentElement,
                  location: {
                     hostname,
                     pathname,
                     search: '',
                     hash: '',
                     replace: vi.fn()
                  }
               }
            },
            {
               provide: RESOLVE_PORTAL_RUNTIME_CONTEXT,
               useValue: resolvePortalContext
            }
         ]
      });
      http = TestBed.inject(HttpTestingController);
      return TestBed.inject(RuntimeConfigService);
   }
});
