import { PORTAL_RUNTIME_PROVIDERS } from '@metabase-workspace/meta/portal-runtime';
import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
   LayoutRegistryService,
   LocalizationService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { Dashboard } from './dashboard';

const registryMock = {
   pluginForSlot: () => null,
   pluginsForPage: () => []
} as unknown as LayoutRegistryService;

const runtime = {
   config: () => ({ tenantId: 'metabank', locale: 'fa' }),
   channel: () => 'web',
   viewer: () => 'anonymous',
   portalRoute: (path: string) => `/metabank/fa/${path}`
};

const i18nMock = { t: (key: string) => key } as unknown as LocalizationService;

describe('Dashboard', () => {
   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [Dashboard],
         providers: [
            ...PORTAL_RUNTIME_PROVIDERS,
            { provide: RuntimeConfigService, useValue: runtime },
            { provide: LayoutRegistryService, useValue: registryMock },
            { provide: LocalizationService, useValue: i18nMock },
            provideHttpClient(),
            provideHttpClientTesting()
         ]
      }).compileComponents();
   });

   it('should create', () => {
      const fixture = TestBed.createComponent(Dashboard);
      fixture.detectChanges();
      expect(fixture.componentInstance).toBeTruthy();
   });

   it('should render page layout with dashboard pageId', () => {
      const fixture = TestBed.createComponent(Dashboard);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('[data-page="dashboard"]')).toBeTruthy();
   });

   it('requests the published dashboard page for the layout', () => {
      const fixture = TestBed.createComponent(Dashboard);
      fixture.detectChanges();
      const requests = TestBed.inject(HttpTestingController).match(request =>
         request.url.endsWith('/pages/dashboard/rendered')
      );
      expect(requests).toHaveLength(1);
   });
});
