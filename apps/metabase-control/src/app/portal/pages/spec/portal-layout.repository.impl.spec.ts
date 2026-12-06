import type { Model } from 'mongoose';
import type { PortalEntity } from '../../schema/index';
import type { ServiceCategoryEntity } from '../../schema/service-category.schema';
import type { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';
import type { ServiceContractRepository } from '../../../widgets/repository/service-contract.repository';
import { PortalLayoutReleaseEnricher } from '../service/portal-layout-release.enricher';
import { PortalLayoutRepositoryImpl } from '../repository/portal-layout.repository.impl';
import type { PortalKycCheck } from '@metabase-workspace/control/contracts';

describe('PortalLayoutRepositoryImpl eKYC policy', () => {
   const portal = {
      portalName: 'metabank',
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
      const legacy = await repository.menuItems('metabank', 'fa', null);
      expect(legacy.find(item => item.key === 'dashboard')).toMatchObject({
         iconType: 'static'
      });

      page.icon = 'animated-asset';
      page.iconType = 'lottie';
      try {
         const animated = await repository.menuItems('metabank', 'fa', null);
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
         Object.assign(portal, { routes: ['/metabank/dashboard'] });

         await expect(repository.routes('metabank')).resolves.toEqual([
            '/metabank/dashboard'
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
            repository.rendered('metabank', 'dashboard', 'fa', verified)
         ).resolves.toBeNull();
         const menu = await repository.menuItems('metabank', 'fa', verified);
         expect(menu.map(item => item.key)).not.toContain('dashboard');
         await expect(
            repository.widgetProxyAccess(
               'metabank',
               ['public-widget'],
               verified
            )
         ).resolves.toMatchObject({ assigned: false, allowed: false });
         await expect(
            repository.canInvokeForKyc('metabank', 'public-widget', 'verified')
         ).resolves.toBe(false);
      });

      it('treats a disabled category like disabled services', async () => {
         menuCategories = [
            { isActive: false, services: [{ route: '/dashboard/' }] }
         ];

         await expect(
            repository.widgetProxyAccess('metabank', ['public-widget'], null)
         ).resolves.toMatchObject({ assigned: false });
      });

      it('keeps the page live while another menu entry for it is active', async () => {
         menuCategories = [
            { services: [{ route: 'dashboard', isActive: false }] },
            { services: [{ route: 'dashboard', isActive: true }] }
         ];

         await expect(
            repository.rendered('metabank', 'dashboard', 'fa', verified)
         ).resolves.not.toBeNull();
         await expect(
            repository.widgetProxyAccess(
               'metabank',
               ['public-widget'],
               verified
            )
         ).resolves.toMatchObject({ assigned: true, allowed: true });
      });

      it('leaves pages without any menu entry untouched', async () => {
         menuCategories = [
            { services: [{ route: 'other-page', isActive: false }] }
         ];

         await expect(
            repository.widgetProxyAccess('metabank', ['public-widget'], null)
         ).resolves.toMatchObject({ assigned: true });
      });
   });

   it('returns all-level and registered-only items for registered users', async () => {
      const result = await repository.rendered('metabank', 'dashboard', 'fa', {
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
      const result = await repository.rendered('metabank', 'dashboard', 'fa', {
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
         'metabank',
         'fa',
         registeredClaims
      );
      const verifiedMenu = await repository.menuItems(
         'metabank',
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
            'metabank',
            'registered-hidden',
            'fa',
            registeredClaims
         )
      ).resolves.not.toBeNull();
      await expect(
         repository.rendered(
            'metabank',
            'registered-hidden',
            'fa',
            verifiedClaims
         )
      ).resolves.toBeNull();
      await expect(
         repository.resolveRendered(
            'metabank',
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
            'metabank',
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
         const menu = await repository.menuItems('metabank', 'fa', null);

         expect(menu.map(item => item.key)).toContain('complete-registration');
         await expect(
            repository.rendered('metabank', 'registered-hidden', 'fa', null)
         ).resolves.not.toBeNull();
      } finally {
         portal.kycEnabled = true;
      }
   });

   it('does not filter layouts when only other KYC checks are selected', async () => {
      portal.kycChecks = ['route', 'proxy'];
      try {
         const menu = await repository.menuItems('metabank', 'fa', null);

         expect(menu.map(item => item.key)).toContain('complete-registration');
         await expect(
            repository.rendered('metabank', 'registered-hidden', 'fa', null)
         ).resolves.not.toBeNull();
      } finally {
         portal.kycChecks = undefined;
      }
   });

   it('enforces the exact KYC visibility policy for widget proxy access', async () => {
      await expect(
         repository.canInvokeForKyc(
            'metabank',
            'registration-widget',
            'registered'
         )
      ).resolves.toBe(true);
      await expect(
         repository.canInvokeForKyc(
            'metabank',
            'registration-widget',
            'verified'
         )
      ).resolves.toBe(false);
      await expect(
         repository.canInvokeForKyc('metabank', 'public-widget', 'verified')
      ).resolves.toBe(true);
   });

   it('resolves anonymous, registered, and verified proxy policy exactly', async () => {
      await expect(
         repository.widgetProxyAccess('metabank', ['public-widget'], null)
      ).resolves.toMatchObject({ allowed: true, anonymousAllowed: true });
      await expect(
         repository.widgetProxyAccess('metabank', ['private-widget'], null)
      ).resolves.toMatchObject({ allowed: false, kycDenied: true });
      await expect(
         repository.widgetProxyAccess('metabank', ['registration-widget'], {
            username: '09121234567',
            roles: [],
            permissions: [],
            kycLevel: 'registered'
         })
      ).resolves.toMatchObject({ allowed: true, anonymousAllowed: false });
      await expect(
         repository.widgetProxyAccess('metabank', ['private-widget'], {
            username: '09121234567',
            roles: [],
            permissions: [],
            kycLevel: 'verified'
         })
      ).resolves.toMatchObject({ allowed: true, anonymousAllowed: false });
      await expect(
         repository.widgetProxyAccess('metabank', ['registration-widget'], {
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
            repository.widgetProxyAccess('metabank', ['private-widget'], null)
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
                       serviceKeys: ['metapay'],
                       serviceRoutes: {},
                       config: {}
                    }
                 ]
               : []
         )
      );
      contractList.mockResolvedValue([
         {
            serviceKey: 'metapay',
            microserviceKey: 'metapay',
            version: 'v1',
            path: 'accounts/cards',
            methods: ['GET'],
            queryParams: [],
            labelFa: 'متاپی',
            labelEn: 'MetaPay',
            descriptionFa: '',
            descriptionEn: '',
            ownerWidgetIds: ['public-widget'],
            status: 'active'
         }
      ]);

      const result = await repository.rendered('metabank', 'dashboard', 'fa', {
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
                  metapay: '/metapay'
               }
            })
         })
      );
   });
});

describe('PortalLayoutRepositoryImpl draft save', () => {
   const page = (status: 'draft' | 'published' | 'inactive') => ({
      pageName: 'dashboard',
      path: 'dashboard',
      icon: 'old-icon',
      iconType: undefined as 'static' | 'lottie' | undefined,
      status,
      version: 3,
      draftSchema: { layout: 'mobile', sections: [] },
      publishedSchema: { layout: 'mobile', sections: [] }
   });
   const updateOne = jest.fn().mockResolvedValue({ matchedCount: 1 });
   let current: ReturnType<typeof page> | undefined;
   const model = {
      findOne: jest.fn(() =>
         Promise.resolve({
            portalName: 'metabank',
            routes: [],
            pages: current ? [current] : []
         })
      ),
      updateOne
   } as unknown as Model<PortalEntity>;
   const repository = new PortalLayoutRepositoryImpl(
      model,
      {} as Model<ServiceCategoryEntity>,
      {} as PortalLayoutReleaseEnricher
   );
   beforeEach(() => {
      jest.clearAllMocks();
      updateOne.mockResolvedValue({ matchedCount: 1 });
   });

   it.each(['published', 'inactive'] as const)(
      'keeps a %s page in that state while its draft changes',
      async status => {
         current = page(status);

         await repository.save('metabank', 'dashboard', {
            layout: 'mobile',
            sections: []
         });

         expect(updateOne).toHaveBeenCalledWith(
            { portalName: 'metabank', 'pages.pageName': 'dashboard' },
            {
               $set: {
                  'pages.$.draftSchema': { layout: 'mobile', sections: [] },
                  'pages.$.widgets': []
               },
               $inc: { 'pages.$.draftRevision': 1 },
               $addToSet: { routes: '/metabank/dashboard' }
            }
         );
         expect(current?.status).toBe(status);
      }
   );

   it('creates a new page as a draft', async () => {
      current = undefined;

      await repository.save('metabank', 'dashboard', {
         layout: 'mobile',
         sections: []
      });

      expect(updateOne).toHaveBeenCalledWith(
         { portalName: 'metabank', 'pages.pageName': { $ne: 'dashboard' } },
         expect.objectContaining({
            $push: {
               pages: expect.objectContaining({
                  pageName: 'dashboard',
                  iconType: 'static',
                  status: 'draft'
               })
            },
            $addToSet: { routes: '/metabank/dashboard' }
         })
      );
   });
   it('reports concurrent creation or deletion instead of silently succeeding', async () => {
      current = undefined;
      updateOne.mockResolvedValueOnce({ matchedCount: 0 });
      await expect(
         repository.save('metabank', 'dashboard', {
            layout: 'mobile',
            sections: []
         })
      ).rejects.toThrow('page_changed');
   });

   it('updates only the supplied page metadata', async () => {
      current = page('published');
      await repository.save(
         'metabank',
         'dashboard',
         { layout: 'mobile', sections: [] },
         { labelFa: 'خانه جدید', layout: 'mobile', sections: [] } as never
      );
      expect(updateOne.mock.calls[0][1].$set).toEqual({
         'pages.$.draftSchema': { layout: 'mobile', sections: [] },
         'pages.$.widgets': [],
         'pages.$.labelFa': 'خانه جدید'
      });
   });

   it('persists an explicit animated type and resets it for a changed legacy icon', async () => {
      current = {
         ...page('published'),
         icon: 'old-icon',
         iconType: 'lottie'
      };

      await repository.save(
         'metabank',
         'dashboard',
         { layout: 'mobile', sections: [] },
         { icon: 'animated-asset', iconType: 'lottie' }
      );
      expect(updateOne.mock.calls[0][1].$set).toMatchObject({
         'pages.$.icon': 'animated-asset',
         'pages.$.iconType': 'lottie'
      });

      await repository.save(
         'metabank',
         'dashboard',
         { layout: 'mobile', sections: [] },
         { icon: 'new-static-icon' }
      );
      expect(updateOne.mock.calls[1][1].$set).toMatchObject({
         'pages.$.icon': 'new-static-icon',
         'pages.$.iconType': 'static'
      });
   });
});

describe('PortalLayoutRepositoryImpl publish', () => {
   const draftSchema = { layout: 'mobile', sections: [{ type: 'hero' }] };
   const updateOne = jest.fn();
   const updateMany = jest.fn().mockResolvedValue({});
   let draftRevision: number | undefined;
   const model = {
      findOne: jest.fn(() =>
         Promise.resolve({
            portalName: 'metabank',
            pages: [
               {
                  pageName: 'dashboard',
                  path: 'dashboard',
                  version: 3,
                  draftRevision,
                  draftSchema
               }
            ]
         })
      ),
      updateOne
   } as unknown as Model<PortalEntity>;
   const repository = new PortalLayoutRepositoryImpl(
      model,
      { updateMany } as unknown as Model<ServiceCategoryEntity>,
      {} as PortalLayoutReleaseEnricher
   );
   beforeEach(() => {
      jest.clearAllMocks();
      updateOne.mockResolvedValue({ matchedCount: 1 });
   });

   it('publishes the draft it read, guarded by version and draft revision', async () => {
      draftRevision = 7;

      await expect(
         repository.publish('metabank', 'dashboard')
      ).resolves.toEqual({ ok: true, version: 4 });

      expect(updateOne).toHaveBeenCalledWith(
         {
            portalName: 'metabank',
            pages: {
               $elemMatch: {
                  pageName: 'dashboard',
                  version: 3,
                  draftRevision: 7
               }
            }
         },
         expect.objectContaining({
            $set: expect.objectContaining({
               'pages.$.publishedSchema': draftSchema,
               'pages.$.status': 'published'
            }),
            $inc: { 'pages.$.version': 1 }
         })
      );
   });

   it('matches pages saved before draft revisions existed', async () => {
      draftRevision = undefined;

      await repository.publish('metabank', 'dashboard');

      expect(updateOne.mock.calls[0][0].pages.$elemMatch.draftRevision).toBe(
         null
      );
   });

   it('rejects a draft that changed meanwhile', async () => {
      draftRevision = 7;
      updateOne.mockResolvedValue({ matchedCount: 0 });

      await expect(
         repository.publish('metabank', 'dashboard')
      ).rejects.toMatchObject({ response: { message: 'page_changed' } });
      expect(updateMany).not.toHaveBeenCalled();
   });
});
