import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ADMIN_CONTROL_API_BASE } from '@metabase-workspace/control/client';
import { PortalManagerApiService } from './portal-manager-api.service';

describe('PortalManagerApiService', () => {
   let service: PortalManagerApiService;

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(),
            { provide: ADMIN_CONTROL_API_BASE, useValue: '/api/admin' }
         ]
      });
      service = TestBed.inject(PortalManagerApiService);
   });

   it('builds logo previews through the current metabase-control origin', () => {
      expect(service.assetUrl('asset-id')).toBe('/api/assets/asset-id');
      expect(
         service.assetUrl('http://127.0.0.1:4301/api/assets/asset-id')
      ).toBe('/api/assets/asset-id');
   });

   it('does not expose arbitrary external branding URLs to the browser', () => {
      expect(service.assetUrl('https://example.com/logo.svg')).toBeNull();
   });
});
