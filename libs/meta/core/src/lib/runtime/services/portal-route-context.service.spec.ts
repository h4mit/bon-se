import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PortalRouteContextService } from './portal-route-context.service';

describe('PortalRouteContextService', () => {
   let service: PortalRouteContextService;
   let http: HttpTestingController;

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [provideHttpClient(), provideHttpClientTesting()]
      });
      service = TestBed.inject(PortalRouteContextService);
      http = TestBed.inject(HttpTestingController);
   });

   afterEach(() => http.verify());

   it('loads the lightweight context without requesting auth-config', async () => {
      const result = service.load('public-partner', 'fa');
      http
         .expectOne(request =>
            request.url.endsWith('/api/fa/public-partner/context')
         )
         .flush({
            portalName: 'public-partner',
            locale: 'fa',
            channel: 'web',
            authenticationRequired: false
         });

      await expect(result).resolves.toBe('ready');
      expect(service.context()?.authenticationRequired).toBe(false);
      http.expectNone(request =>
         request.url.endsWith('/api/fa/public-partner/auth-config')
      );
   });

   it('maps a definitive missing portal to not_found', async () => {
      const result = service.load('missing', 'fa');
      http
         .expectOne(request => request.url.endsWith('/api/fa/missing/context'))
         .flush(
            { code: 'portal_not_found' },
            { status: 404, statusText: 'Not Found' }
         );

      await expect(result).resolves.toBe('not_found');
      expect(service.context()).toBeNull();
   });

   it('keeps the backend 403 reason for the forbidden route', async () => {
      const result = service.load('pwa-only', 'fa');
      http
         .expectOne(request => request.url.endsWith('/api/fa/pwa-only/context'))
         .flush(
            {
               code: 'portal_channel_denied',
               message: {
                  fa: 'این پورتال برای کانال فعلی در دسترس نیست.',
                  en: 'This portal is unavailable for the current channel.'
               }
            },
            { status: 403, statusText: 'Forbidden' }
         );

      await expect(result).resolves.toBe('forbidden');
      expect(service.accessError()).toEqual({
         status: 403,
         code: 'portal_channel_denied',
         message: {
            fa: 'این پورتال برای کانال فعلی در دسترس نیست.',
            en: 'This portal is unavailable for the current channel.'
         }
      });
   });

   it('stores and clears a local viewport denial for the forbidden page', () => {
      service.setLocalAccessDenied({
         status: 403,
         code: 'portal_viewport_denied'
      });

      expect(service.accessError()).toEqual({
         status: 403,
         code: 'portal_viewport_denied'
      });

      service.clearLocalAccessDenied();
      expect(service.accessError()).toBeNull();
   });

   it('shares the context request for the same portal and locale', async () => {
      const first = service.load('metabank', 'fa');
      const second = service.load('metabank', 'fa');
      const requests = http.match(request =>
         request.url.endsWith('/api/fa/metabank/context')
      );
      expect(requests).toHaveLength(1);
      requests[0]?.flush({
         portalName: 'metabank',
         locale: 'fa',
         channel: 'web',
         authenticationRequired: true
      });

      await expect(first).resolves.toBe('ready');
      await expect(second).resolves.toBe('ready');
   });
});
