import type { Model } from 'mongoose';
import type { PortalEntity } from '../../schema/index';
import type { ServiceCategoryEntity } from '../../schema/service-category.schema';
import type { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';
import type { ServiceContractRepository } from '../../../widgets/repository/service-contract.repository';
import { PortalLayoutReleaseEnricher } from '../service/portal-layout-release.enricher';
import { PortalLayoutRepositoryImpl } from '../repository/portal-layout.repository.impl';
import type { PortalKycCheck } from '@bon3/control-contracts';

describe('PortalLayoutRepositoryImpl eKYC policy', () => {
   const portal = {
      portalName: 'bon3',
      kycEnabled: true,
      kycChecks: undefined as PortalKycCheck[] | undefined,
      pages: [
         {
            pageName: 'dashboard',
            path: 'dashboard',
            category: 'pages',
            icon: 'PAGE',
            iconType: undefined as 'static' | 'lottie' | undefined,
            labelFa: 'خانه',
            labelEn: 'Home',
            showInMenu: true,
            order: 1,
            widgets: [],
            kycVisibility: 'all',
            status: 'published',
            version: 1,
            visibleRoles: [],
            visibleUsers: [],
            requiredPermissions: [],
            draftSchema: {
               layout: 'mobile',
               sections: []
            },
            publishedSchema: {
               layout: 'mobile',
               sections: [
                  {
                     type: 'widgets',
                     sectionId: 'main',
                     items: [
                        {
                           type: 'slot',
                           slotId: 'public-slot',
                           widgetId: 'public-widget',
                           allowWithoutKyc: true
                        },
                        {
                           type: 'slot',
                           slotId: 'private-slot',
                           widgetId: 'private-widget',
                           kycVisibility: 'verified'
                        },
                        {
                           type: 'slot',
                           slotId: 'registration-slot',
                           widgetId: 'registration-widget',
                           kycVisibility: 'registered'
                        }
                     ]
                  }
               ]
            }
         },
         {
            pageName: 'complete-registration',
            path: 'complete-registration',
            category: 'pages',
            labelFa: 'تکمیل ثبت‌نام',
            labelEn: 'Complete registration',
            showInMenu: true,
            order: 2,
            widgets: [],
            kycVisibility: 'registered',
            status: 'published',
            version: 1,
            visibleRoles: [],
            visibleUsers: [],
            requiredPermissions: [],
            publishedSchema: {
               layout: 'mobile',
               sections: []
            }
         },
         {
            pageName: 'registered-hidden',
            path: 'registered-hidden',
            category: 'pages',
            labelFa: 'صفحه ثبت‌نام',
            labelEn: 'Registered page',
            showInMenu: false,
            order: 3,
            widgets: [],
            kycVisibility: 'registered',
            status: 'published',
            version: 1,
            visibleRoles: [],
            visibleUsers: [],
            requiredPermissions: [],
            publishedSchema: {
               layout: 'mobile',
               sections: []
            }
         },
         {
            pageName: 'verified-service',
            path: 'verified-service',
            category: 'pages',
            labelFa: 'خدمت احراز هویت‌شده',
            labelEn: 'Verified service',
            showInMenu: true,
            order: 4,
            widgets: [],
            kycVisibility: 'verified',
            status: 'published',
            version: 1,
            visibleRoles: [],
            visibleUsers: [],
            requiredPermissions: [],
            publishedSchema: {
               layout: 'mobile',
               sections: []
            }
         }
      ]
   };
   let foundPortal: typeof portal | null = portal;
   const findPortal = jest.fn(() => ({
      lean: () => Promise.resolve(foundPortal)
   }));
   const model = { findOne: findPortal } as unknown as Model<PortalEntity>;
   const releaseList = jest.fn().mockResolvedValue([]);
   const contractList = jest.fn().mockResolvedValue([]);
   const releases = { list: releaseList } as unknown as WidgetReleaseRepository;
   const contracts = {
      list: contractList
   } as unknown as ServiceContractRepository;
   interface MenuCategoryFixture {
      isActive?: boolean;
      services: { route: string; isActive?: boolean }[];
   }
   let menuCategories: MenuCategoryFixture[] = [];
   const serviceCategoryModel = {
      find: jest.fn(() => ({ lean: () => Promise.resolve(menuCategories) }))
   } as unknown as Model<ServiceCategoryEntity>;
   const repository = new PortalLayoutRepositoryImpl(
      model,
      serviceCategoryModel,
      new PortalLayoutReleaseEnricher(releases, contracts)
   );

   beforeEach(() => {
      foundPortal = portal;
      releaseList.mockResolvedValue([]);
      contractList.mockResolvedValue([]);
      menuCategories = [];
   });

   it('defaults legacy page-menu icons to static and exposes lottie metadata', async () => {
      const page = portal.pages[0];
      const legacy = await repository.menuItems('bon3', 'fa', null);
      expect(legacy.find(item => item.key === 'dashboard')).toMatchObject({
         iconType: 'static'
      });

      page.icon = 'animated-asset';
      page.iconType = 'lottie';
      try {
         const animated = await repository.menuItems('bon3', 'fa', null);
         expect(animated.find(item => item.key === 'dashboard')).toMatchObject({
            icon: 'animated-asset',
            iconType: 'lottie'
         });
      } finally {
         page.icon = 'PAGE';
         page.iconType = undefined;
      }
   });

   describe('portal routes', () => {
      it('returns the stored route contract', async () => {
         Object.assign(portal, { routes: ['/bon3/dashboard'] });

         await expect(repository.routes('bon3')).resolves.toEqual([
            '/bon3/dashboard'
         ]);
      });

      it('rejects an unknown portal', async () => {
         foundPortal = null;

         await expect(repository.routes('unknown')).rejects.toMatchObject({
            response: { message: 'portal_not_found' }
         });
      });
   });

   describe('services disabled in the menu', () => {
      const verified = {
         username: '09121234567',
         roles: [],
         permissions: [],
         kycLevel: 'verified' as const
      };

      it('blocks the page, its menu entry and its widgets API when every entry is off', async () => {
         menuCategories = [
            { services: [{ route: 'dashboard', isActive: false }] }
         ];

         await expect(
            repository.rendered('bon3', 'dashboard', 'fa', verified)
         ).resolves.toBeNull();
         const menu = await repository.menuItems('bon3', 'fa', verified);
         expect(menu.map(item => item.key)).not.toContain('dashboard');
         await expect(
            repository.widgetProxyAccess('bon3', ['public-widget'], verified)
         ).resolves.toMatchObject({ assigned: false, allowed: false });
         await expect(
            repository.canInvokeForKyc('bon3', 'public-widget', 'verified')
         ).resolves.toBe(false);
      });

      it('treats a disabled category like disabled services', async () => {
         menuCategories = [
            { isActive: false, services: [{ route: '/dashboard/' }] }
         ];

         await expect(
            repository.widgetProxyAccess('bon3', ['public-widget'], null)
         ).resolves.toMatchObject({ assigned: false });
      });

      it('keeps the page live while another menu entry for it is active', async () => {
         menuCategories = [
            { services: [{ route: 'dashboard', isActive: false }] },
            { services: [{ route: 'dashboard', isActive: true }] }
         ];

         await expect(
            repository.rendered('bon3', 'dashboard', 'fa', verified)
         ).resolves.not.toBeNull();
         await expect(
            repository.widgetProxyAccess('bon3', ['public-widget'], verified)
         ).resolves.toMatchObject({ assigned: true, allowed: true });
      });

      it('leaves pages without any menu entry untouched', async () => {
         menuCategories = [
            { services: [{ route: 'other-page', isActive: false }] }
         ];

         await expect(
            repository.widgetProxyAccess('bon3', ['public-widget'], null)
         ).resolves.toMatchObject({ assigned: true });
      });
   });

   it('returns all-level and registered-only items for registered users', async () => {
      const result = await repository.rendered('bon3', 'dashboard', 'fa', {
         username: '09121234567',
         roles: [],
         permissions: [],
         kycLevel: 'registered'
      });

      expect(result?.kyc).toEqual({
         enabled: true,
         verified: false,
         level: 'registered'
      });
      expect(result?.schema.sections).toEqual([
         expect.objectContaining({
            sectionId: 'main',
            items: expect.arrayContaining([
               expect.objectContaining({
                  widgetId: 'public-widget',
                  allowWithoutKyc: true
               }),
               expect.objectContaining({
                  widgetId: 'registration-widget',
                  kycVisibility: 'registered'
               })
            ])
         })
      ]);
      expect(result?.schema.sections[0]?.items).toHaveLength(2);
   });

   it('hides registered-only items after eKYC verification', async () => {
      const result = await repository.rendered('bon3', 'dashboard', 'fa', {
         username: '09121234567',
         roles: [],
         permissions: [],
         kycLevel: 'verified'
      });

      const widgets = result?.schema.sections
         .flatMap(section => section.items ?? [])
         .filter(item => item.type === 'slot');
      expect(result?.kyc.verified).toBe(true);
      expect(widgets).toHaveLength(2);
      expect(widgets).toEqual(
         expect.not.arrayContaining([
            expect.objectContaining({ widgetId: 'registration-widget' })
         ])
      );
   });

   it('applies exact KYC visibility to menu and direct page access', async () => {
      const registeredClaims = {
         username: '09121234567',
         roles: [],
         permissions: [],
         kycLevel: 'registered' as const
      };
      const verifiedClaims = {
         ...registeredClaims,
         kycLevel: 'verified' as const
      };

      const registeredMenu = await repository.menuItems(
         'bon3',
         'fa',
         registeredClaims
      );
      const verifiedMenu = await repository.menuItems(
         'bon3',
         'fa',
         verifiedClaims
      );

      expect(registeredMenu.map(item => item.key)).toContain(
         'complete-registration'
      );
      expect(verifiedMenu.map(item => item.key)).not.toContain(
         'complete-registration'
      );
      await expect(
         repository.rendered(
            'bon3',
            'registered-hidden',
            'fa',
            registeredClaims
         )
      ).resolves.not.toBeNull();
      await expect(
         repository.rendered('bon3', 'registered-hidden', 'fa', verifiedClaims)
      ).resolves.toBeNull();
      await expect(
         repository.resolveRendered(
            'bon3',
            'registered-hidden',
            'fa',
            verifiedClaims
         )
      ).resolves.toEqual({
         page: null,
         accessError: 'kyc_level_forbidden'
      });
      await expect(
         repository.resolveRendered(
            'bon3',
            'verified-service',
            'fa',
            registeredClaims
         )
      ).resolves.toEqual({
         page: null,
         accessError: 'kyc_required'
      });
   });

   it('does not apply page KYC visibility when portal KYC is disabled', async () => {
      portal.kycEnabled = false;
      try {
         const menu = await repository.menuItems('bon3', 'fa', null);

         expect(menu.map(item => item.key)).toContain('complete-registration');
         await expect(
            repository.rendered('bon3', 'registered-hidden', 'fa', null)
         ).resolves.not.toBeNull();
      } finally {
         portal.kycEnabled = true;
      }
   });

   it('does not filter layouts when only other KYC checks are selected', async () => {
      portal.kycChecks = ['route', 'proxy'];
      try {
         const menu = await repository.menuItems('bon3', 'fa', null);

         expect(menu.map(item => item.key)).toContain('complete-registration');
         await expect(
            repository.rendered('bon3', 'registered-hidden', 'fa', null)
         ).resolves.not.toBeNull();
      } finally {
         portal.kycChecks = undefined;
      }
   });

   it('enforces the exact KYC visibility policy for widget proxy access', async () => {
      await expect(
         repository.canInvokeForKyc('bon3', 'registration-widget', 'registered')
      ).resolves.toBe(true);
      await expect(
         repository.canInvokeForKyc('bon3', 'registration-widget', 'verified')
      ).resolves.toBe(false);
      await expect(
         repository.canInvokeForKyc('bon3', 'public-widget', 'verified')
      ).resolves.toBe(true);
   });

   it('resolves anonymous, registered, and verified proxy policy exactly', async () => {
      await expect(
         repository.widgetProxyAccess('bon3', ['public-widget'], null)
      ).resolves.toMatchObject({ allowed: true, anonymousAllowed: true });
      await expect(
         repository.widgetProxyAccess('bon3', ['private-widget'], null)
      ).resolves.toMatchObject({ allowed: false, kycDenied: true });
      await expect(
         repository.widgetProxyAccess('bon3', ['registration-widget'], {
            username: '09121234567',
            roles: [],
            permissions: [],
            kycLevel: 'registered'
         })
      ).resolves.toMatchObject({ allowed: true, anonymousAllowed: false });
      await expect(
         repository.widgetProxyAccess('bon3', ['private-widget'], {
            username: '09121234567',
            roles: [],
            permissions: [],
            kycLevel: 'verified'
         })
      ).resolves.toMatchObject({ allowed: true, anonymousAllowed: false });
      await expect(
         repository.widgetProxyAccess('bon3', ['registration-widget'], {
            username: '09121234567',
            roles: [],
            permissions: [],
            kycLevel: 'verified'
         })
      ).resolves.toMatchObject({ allowed: false, kycDenied: true });
   });

   it('does not apply proxy KYC when only other checks are selected', async () => {
      portal.kycChecks = ['route', 'layout'];
      try {
         await expect(
            repository.widgetProxyAccess('bon3', ['private-widget'], null)
         ).resolves.toMatchObject({
            assigned: true,
            allowed: true,
            anonymousAllowed: true,
            kycDenied: false
         });
      } finally {
         portal.kycChecks = undefined;
      }
   });

   it('injects every declared backend service assigned to a widget', async () => {
      releaseList.mockImplementation((widgetId: string) =>
         Promise.resolve(
            widgetId === 'public-widget'
               ? [
                    {
                       widgetId,
                       version: '1.0.0',
                       buildUrl: '/widget.js',
                       elementTag: 'mb-public-widget',
                       integrity: 'sha384-test',
                       status: 'active',
                       channel: 'stable',
                       rolloutPercent: 100,
                       serviceKeys: ['payments'],
                       serviceRoutes: {},
                       config: {}
                    }
                 ]
               : []
         )
      );
      contractList.mockResolvedValue([
         {
            serviceKey: 'payments',
            microserviceKey: 'payments',
            version: 'v1',
            path: 'accounts/cards',
            methods: ['GET'],
            queryParams: [],
            labelFa: 'متاپی',
            labelEn: 'payments',
            descriptionFa: '',
            descriptionEn: '',
            ownerWidgetIds: ['public-widget'],
            status: 'active'
         }
      ]);

      const result = await repository.rendered('bon3', 'dashboard', 'fa', {
         username: '09121234567',
         roles: [],
         permissions: [],
         kycLevel: 'verified'
      });
      const slot = result?.schema.sections
         .flatMap(section => section.items ?? [])
         .find(
            item => item.type === 'slot' && item.widgetId === 'public-widget'
         );

      expect(slot).toEqual(
         expect.objectContaining({
            widgetConfig: expect.objectContaining({
               serviceRoutes: {
                  payments: '/payments'
               }
            })
         })
      );
   });
});
