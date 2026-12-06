import type { Logger } from '@nestjs/common';
import type { ViewerClaims } from '@metabase-workspace/control/contracts';
import type { PortalCatalogRepository } from '../../catalog/repository/portal-catalog.repository';
import type { ServiceCategoryRepository } from '../repository/service-category.repository';
import type { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import type {
   PortalPageEntity,
   ServiceCategoryEntity
} from '../../schema/index';
import { serviceCategoryCacheKey } from '../helper/service-category-cache';
import { ServiceMenuService } from '../service/service-menu.service';

describe('ServiceMenuService viewer cache', () => {
   const categories = { listActive: jest.fn() };
   const portals = { findByName: jest.fn() };
   const cache = { get: jest.fn(), set: jest.fn() };
   const service = new ServiceMenuService(
      categories as unknown as ServiceCategoryRepository,
      portals as unknown as PortalCatalogRepository,
      cache as unknown as RedisJsonCacheService,
      { warn: jest.fn() } as unknown as Logger
   );
   const viewer: ViewerClaims = {
      username: 'viewer',
      roles: [],
      permissions: [],
      kycLevel: 'registered'
   };
   const category = {
      key: 'payments',
      services: [
         {
            key: 'payment',
            route: '/payment/',
            isDisabled: true,
            isComingSoon: false
         }
      ]
   } as ServiceCategoryEntity;
   const page = {
      pageName: 'payment',
      path: 'payment',
      status: 'published',
      kycVisibility: 'registered',
      labelFa: 'پرداخت'
   } as PortalPageEntity;
   const request = {
      portalName: 'portal',
      lang: 'fa',
      channel: 'web',
      claims: viewer
   };

   beforeEach(() => {
      jest.clearAllMocks();
      categories.listActive.mockResolvedValue([category]);
      portals.findByName.mockResolvedValue({
         pages: [page],
         kycChecks: ['layout']
      });
      cache.get.mockResolvedValue(null);
      cache.set.mockResolvedValue(undefined);
      process.env.SERVICE_MENU_CACHE_TTL_SECONDS = '120';
   });

   it('separates KYC levels while retaining page labels and normalized routes', async () => {
      const registered = await service.visibleMenu(request);
      const verified = await service.visibleMenu({
         ...request,
         claims: { ...viewer, kycLevel: 'verified' }
      });
      expect(registered).toEqual([
         {
            ...category,
            services: [
               expect.objectContaining({
                  labelFa: 'پرداخت',
                  iconType: 'static',
                  isDisabled: true,
                  isComingSoon: false
               })
            ]
         }
      ]);
      expect(verified).toEqual([]);
      expect(cache.get.mock.calls[0][0]).not.toBe(cache.get.mock.calls[1][0]);
   });

   it('uses the linked page icon type for an animated menu icon', async () => {
      portals.findByName.mockResolvedValue({
         pages: [{ ...page, icon: 'animated-asset', iconType: 'lottie' }],
         kycChecks: ['layout']
      });

      await expect(service.visibleMenu(request)).resolves.toEqual([
         {
            ...category,
            services: [
               expect.objectContaining({
                  icon: 'animated-asset',
                  iconType: 'lottie'
               })
            ]
         }
      ]);
   });

   it('prefers a service icon over the linked page icon', async () => {
      categories.listActive.mockResolvedValue([
         {
            ...category,
            services: [{ ...category.services[0], icon: 'service-icon' }]
         }
      ]);
      portals.findByName.mockResolvedValue({
         pages: [{ ...page, icon: 'page-icon', iconType: 'lottie' }],
         kycChecks: ['layout']
      });

      await expect(service.visibleMenu(request)).resolves.toEqual([
         {
            ...category,
            services: [
               expect.objectContaining({
                  icon: 'service-icon',
                  iconType: 'static'
               })
            ]
         }
      ]);
   });

   it('applies parent page visibility and keeps feature labels for a deep-link', async () => {
      categories.listActive.mockResolvedValue([
         {
            ...category,
            services: [
               {
                  ...category.services[0],
                  route: 'payment/contacts',
                  labelFa: 'مخاطبین'
               }
            ]
         }
      ]);

      await expect(service.visibleMenu(request)).resolves.toEqual([
         expect.objectContaining({
            services: [expect.objectContaining({ labelFa: 'مخاطبین' })]
         })
      ]);

      portals.findByName.mockResolvedValue({
         pages: [{ ...page, status: 'draft' }],
         kycChecks: ['layout']
      });
      await expect(service.visibleMenu(request)).resolves.toEqual([]);
   });

   it('uses linked page permissions and respects disabled layout KYC', async () => {
      portals.findByName.mockResolvedValue({
         pages: [{ ...page, requiredPermissions: ['payments.read'] }],
         kycChecks: []
      });
      await expect(service.visibleMenu(request)).resolves.toEqual([]);
      await expect(
         service.visibleMenu({
            ...request,
            claims: {
               ...viewer,
               kycLevel: 'verified',
               permissions: ['payments.read']
            }
         })
      ).resolves.toHaveLength(1);
   });

   it('falls back to MongoDB when Redis is unavailable', async () => {
      cache.get.mockRejectedValue(new Error('unavailable'));
      cache.set.mockRejectedValue(new Error('unavailable'));
      await expect(service.visibleMenu(request)).resolves.toHaveLength(1);
   });

   it('does not collide between roles and permissions or anonymous and named viewers', () => {
      const scope = {
         portalName: 'portal',
         lang: 'fa',
         channel: 'web',
         userScope: 'viewer',
         roles: ['a'],
         permissions: ['b']
      };
      expect(serviceCategoryCacheKey(scope)).not.toBe(
         serviceCategoryCacheKey({
            ...scope,
            roles: ['a', 'b'],
            permissions: []
         })
      );
      expect(serviceCategoryCacheKey({ ...scope, userScope: null })).not.toBe(
         serviceCategoryCacheKey({ ...scope, userScope: 'anonymous' })
      );
      expect(serviceCategoryCacheKey({ ...scope, roles: ['b', 'a'] })).toBe(
         serviceCategoryCacheKey({ ...scope, roles: ['a', 'b'] })
      );
   });
});
