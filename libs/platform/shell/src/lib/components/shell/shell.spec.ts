import { CONTROL_CLIENT_RUNTIME } from '@bon3/control-client';
import { DeferBlockState, TestBed } from '@angular/core/testing';
import { Router, RouterModule } from '@angular/router';
import {
   AppSettingsService,
   BANK_FEATURES,
   BANK_SERVICE_PLUGINS,
   IntentBus,
   LocalizationService,
   RuntimeConfigService
} from '@bon3/core';
import {
   PortalMenuService,
   ServiceCategoryService,
   type PortalMenuItem
} from '@bon3/control-client';
import { of } from 'rxjs';
import { PortalBiometricService } from '../../portal-auth/services/portal-biometric.service';
import { Shell } from './shell';

jest.mock('@teyf/design-system/configure', () => ({
   configureTeyfComponents: jest.fn()
}));

const runtimeMock = {
   config: () => ({
      tenantId: 'test-tenant',
      locale: 'fa',
      theme: 'light',
      settings: {
         currencyBase: 'irr',
         fontScale: 'md',
         fontFamily: 'yekan-bakh'
      },
      features: {}
   }),
   featureEnabled: () => false,
   channel: () => 'portal',
   portalRoute: (path: string) => `/${path}`
} as unknown as RuntimeConfigService;

const appSettingsMock = {
   settings: () => ({
      theme: 'light',
      locale: 'fa',
      currencyBase: 'irr',
      fontScale: 'md',
      fontFamily: 'yekan-bakh'
   }),
   localeNeedsReload: () => false,
   setTheme: () => void 0,
   setLocale: () => void 0,
   setCurrencyBase: () => void 0,
   setFontFamily: () => void 0,
   setFontScale: () => void 0
} as unknown as AppSettingsService;
const i18nMock = { t: (key: string) => key } as unknown as LocalizationService;
const portalMenuMock = {
   listVisible: () => of([])
} as unknown as PortalMenuService;
const serviceCategoryMock = {
   listVisible: () => of([])
} as unknown as ServiceCategoryService;

function menuItem(route: string, order: number): PortalMenuItem {
   return {
      key: route.replace(/^\//, ''),
      category: 'pages',
      route,
      widgetId: route,
      icon: 'PAGE',
      methods: [],
      queryParams: [],
      widgetVersion: '1.0.0',
      label: route,
      order
   };
}

describe('Shell', () => {
   afterEach(() => jest.restoreAllMocks());

   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [Shell, RouterModule.forRoot([])],
         providers: [
            {
               provide: CONTROL_CLIENT_RUNTIME,
               useExisting: RuntimeConfigService
            },
            { provide: RuntimeConfigService, useValue: runtimeMock },
            { provide: AppSettingsService, useValue: appSettingsMock },
            { provide: LocalizationService, useValue: i18nMock },
            { provide: PortalMenuService, useValue: portalMenuMock },
            { provide: ServiceCategoryService, useValue: serviceCategoryMock },
            { provide: BANK_FEATURES, useValue: [] },
            { provide: BANK_SERVICE_PLUGINS, useValue: [] },
            {
               provide: IntentBus,
               useValue: { register: jest.fn(() => jest.fn()) }
            },
            {
               provide: PortalBiometricService,
               useValue: {
                  status: jest.fn(),
                  enable: jest.fn(),
                  forget: jest.fn()
               }
            }
         ]
      }).compileComponents();
   });

   it('should create', () => {
      const fixture = TestBed.createComponent(Shell);
      fixture.detectChanges();
      expect(fixture.componentInstance).toBeTruthy();
   });

   it.each([
      ['fa', 'Persian'],
      ['en', 'Latin']
   ] as const)(
      'uses the default %s wordmark for an unbranded portal',
      (locale, wordmark) => {
         jest.spyOn(runtimeMock, 'config').mockReturnValue({
            ...runtimeMock.config(),
            locale
         });
         const fixture = TestBed.createComponent(Shell);
         fixture.detectChanges();
         const brand = fixture.nativeElement.querySelector('.sidebar .brand');
         expect(brand.querySelector('.brand-logo').getAttribute('src')).toBe(
            'logos/Bon3-Symbol.svg'
         );
         expect(
            brand.querySelector('.brand-wordmark').getAttribute('src')
         ).toBe(`logos/Bon3-${wordmark}.svg`);
      }
   );

   it('keeps the configured portal name and logo', () => {
      jest.spyOn(runtimeMock, 'config').mockReturnValue({
         ...runtimeMock.config(),
         branding: {
            displayName: 'Demo',
            logoUrls: { app: '/api/assets/demo' }
         }
      });
      const fixture = TestBed.createComponent(Shell);
      fixture.detectChanges();
      const brand = fixture.nativeElement.querySelector('.sidebar .brand');
      expect(brand.querySelector('.brand-logo').getAttribute('src')).toBe(
         '/api/assets/demo'
      );
      expect(brand.querySelector('strong').textContent).toBe('Demo');
      expect(brand.querySelector('.brand-wordmark')).toBeNull();
   });

   it('should reflect tenantId from runtime config', () => {
      const fixture = TestBed.createComponent(Shell);
      fixture.detectChanges();
      expect(fixture.componentInstance.tenantId()).toBe('test-tenant');
   });

   it('passes mobile navigation labels to Teyf as plain text', () => {
      const transferItem: PortalMenuItem = {
         key: 'transfers',
         category: 'services',
         route: '/transfers',
         widgetId: 'transfers-widget',
         icon: '<svg></svg>',
         methods: [],
         queryParams: [],
         widgetVersion: '1.0.0',
         label: 'انتقال وجه',
         order: 0
      };
      jest
         .spyOn(portalMenuMock, 'listVisible')
         .mockReturnValue(of([transferItem]));

      const fixture = TestBed.createComponent(Shell);
      fixture.detectChanges();

      expect(fixture.componentInstance.mobileNavItems()[0]?.label).toBe(
         transferItem.label
      );
   });

   it('navigates only to published nav items and preserves a current route with query or fragment', async () => {
      const router = TestBed.inject(Router);
      jest
         .spyOn(router, 'url', 'get')
         .mockReturnValue('/dashboard?filter=recent#balance');
      const navigate = jest
         .spyOn(router, 'navigateByUrl')
         .mockResolvedValue(true);
      jest
         .spyOn(portalMenuMock, 'listVisible')
         .mockReturnValue(
            of([menuItem('/dashboard', 0), menuItem('/cards', 1)])
         );
      const fixture = TestBed.createComponent(Shell);
      await fixture.whenStable();

      expect(fixture.componentInstance.currentMobileNavId()).toBe('dashboard');
      expect(fixture.componentInstance.isCurrentRouteInMenu()).toBe(true);

      fixture.componentInstance.onMobileNavChange(
         new CustomEvent('teyf-change', { detail: { id: 'dashboard' } })
      );
      expect(navigate).not.toHaveBeenCalled();

      fixture.componentInstance.onMobileNavChange(
         new CustomEvent('teyf-change', { detail: { id: 'outside' } })
      );
      expect(navigate).not.toHaveBeenCalled();

      fixture.componentInstance.onMobileNavChange(
         new CustomEvent('teyf-change', { detail: { id: 'cards' } })
      );
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith('/cards');
   });

   it('compares a tap with the pending navigation, not the page still shown', async () => {
      const router = TestBed.inject(Router);
      jest.spyOn(router, 'url', 'get').mockReturnValue('/dashboard');
      const navigate = jest
         .spyOn(router, 'navigateByUrl')
         .mockResolvedValue(true);
      jest
         .spyOn(portalMenuMock, 'listVisible')
         .mockReturnValue(
            of([menuItem('/dashboard', 0), menuItem('/cards', 1)])
         );
      const fixture = TestBed.createComponent(Shell);
      await fixture.whenStable();
      // A tap on "cards" started a navigation that has not ended yet.
      jest.spyOn(router, 'currentNavigation').mockReturnValue({
         extractedUrl: router.parseUrl('/cards?tab=1')
      } as unknown as ReturnType<Router['currentNavigation']>);

      fixture.componentInstance.onMobileNavChange(
         new CustomEvent('teyf-change', { detail: { id: 'cards' } })
      );
      expect(navigate).not.toHaveBeenCalled();

      fixture.componentInstance.onMobileNavChange(
         new CustomEvent('teyf-change', { detail: { id: 'dashboard' } })
      );
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith('/dashboard');
   });

   it('uses stable menu ids and keeps the first route between four items', async () => {
      jest
         .spyOn(portalMenuMock, 'listVisible')
         .mockReturnValue(
            of([
               menuItem('/fourth', 4),
               menuItem('/home', 0),
               menuItem('/second', 2),
               menuItem('/third', 3),
               menuItem('/first', 1)
            ])
         );
      const fixture = TestBed.createComponent(Shell);
      await fixture.whenStable();

      expect(
         fixture.componentInstance.mobileNavItems().map(item => item.id)
      ).toEqual(['first', 'second', 'home', 'third', 'fourth']);
      expect(fixture.componentInstance.mobileNavItems()[2]).not.toHaveProperty(
         'isCenter'
      );
   });

   it('gives the Teyf navigation the Persian document direction', async () => {
      const router = TestBed.inject(Router);
      jest.spyOn(router, 'url', 'get').mockReturnValue('/dashboard');
      jest
         .spyOn(portalMenuMock, 'listVisible')
         .mockReturnValue(of([menuItem('/dashboard', 0)]));
      const fixture = TestBed.createComponent(Shell);
      await fixture.whenStable();
      const [navigationBlock] = await fixture.getDeferBlocks();
      await navigationBlock.render(DeferBlockState.Complete);

      expect(
         fixture.nativeElement
            .querySelector('teyf-bottom-navigation')
            ?.getAttribute('dir')
      ).toBe('rtl');
   });

   it('gives the Teyf navigation the English document direction', async () => {
      const router = TestBed.inject(Router);
      jest.spyOn(router, 'url', 'get').mockReturnValue('/dashboard');
      jest.spyOn(runtimeMock, 'config').mockReturnValue({
         ...runtimeMock.config(),
         locale: 'en'
      });
      jest
         .spyOn(portalMenuMock, 'listVisible')
         .mockReturnValue(of([menuItem('/dashboard', 0)]));
      const fixture = TestBed.createComponent(Shell);
      await fixture.whenStable();
      const [navigationBlock] = await fixture.getDeferBlocks();
      await navigationBlock.render(DeferBlockState.Complete);

      expect(
         fixture.nativeElement
            .querySelector('teyf-bottom-navigation')
            ?.getAttribute('dir')
      ).toBe('ltr');
   });

   it('passes a published .lottie page icon to the Teyf navigation item', async () => {
      const assetId = '019a02f4-c088-7e37-8ed4-961afe33862c';
      const item: PortalMenuItem = {
         ...menuItem('/dashboard', 0),
         icon: assetId,
         iconType: 'lottie',
         label: 'Home'
      };
      jest.spyOn(portalMenuMock, 'listVisible').mockReturnValue(of([item]));

      const fixture = TestBed.createComponent(Shell);
      await fixture.whenStable();

      expect(fixture.componentInstance.mobileNavItems()).toEqual([
         expect.objectContaining({
            id: 'dashboard',
            label: 'Home',
            lottie: `/api/assets/${assetId}`,
            icon: expect.stringContaining('<svg')
         })
      ]);
   });

   it('does not mount the bottom navigation when the published menu is empty', async () => {
      const router = TestBed.inject(Router);
      jest.spyOn(router, 'url', 'get').mockReturnValue('/dashboard');
      const fixture = TestBed.createComponent(Shell);
      await fixture.whenStable();

      expect(fixture.componentInstance.mobileNavItems()).toEqual([]);
      expect(fixture.componentInstance.isCurrentRouteInMenu()).toBe(false);
      expect(
         fixture.nativeElement.querySelector('teyf-bottom-navigation')
      ).toBeNull();
   });
});
