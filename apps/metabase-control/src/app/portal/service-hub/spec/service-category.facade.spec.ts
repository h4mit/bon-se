import type { ServiceCategoryDto } from '../dto/service-hub.dto';
import type { ServiceCategoryRepository } from '../repository/service-category.repository';
import type { WidgetBindingRepository } from '../../widget-releases/repository/widget-binding.repository';
import type { WidgetVersionRepository } from '../../../widgets/repository/widget-version.repository';
import type { PortalPageAdminRepository } from '../../pages/repository/portal-page-admin.repository';
import type { ServiceContractRepository } from '../../../widgets/repository/service-contract.repository';
import type { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { ServiceCategoryFacade } from '../facade/service-category.facade';

describe('ServiceCategoryFacade', () => {
   const categories = {
      upsert: jest.fn(),
      listAll: jest.fn(),
      delete: jest.fn(),
      setActive: jest.fn()
   } as unknown as jest.Mocked<ServiceCategoryRepository>;
   const widgetVersions = {
      set: jest.fn()
   } as unknown as jest.Mocked<WidgetVersionRepository>;
   const bindings = {
      upsert: jest.fn()
   } as unknown as jest.Mocked<WidgetBindingRepository>;
   const services = {
      get: jest.fn()
   } as unknown as jest.Mocked<ServiceContractRepository>;
   const pages = {
      list: jest.fn()
   } as unknown as jest.Mocked<PortalPageAdminRepository>;
   const cache = {
      deletePrefix: jest.fn()
   } as unknown as jest.Mocked<RedisJsonCacheService>;
   const consistency = {
      withResolvedActive: jest.fn(async (_keys, resolve, work) => {
         await resolve();
         return work();
      })
   };

   const facade = new ServiceCategoryFacade(
      categories,
      widgetVersions,
      bindings,
      services,
      pages,
      consistency as never,
      cache
   );
   const dto: ServiceCategoryDto = {
      portalName: 'metabank',
      key: 'payments',
      icon: 'wallet',
      labelFa: 'پرداخت',
      labelEn: 'Payments',
      services: [
         {
            key: 'transfer',
            route: 'transfer',
            serviceKey: 'transfer-api',
            widgetId: 'transfer-1.0.0',
            widgetVersion: '1.0.0',
            icon: 'send',
            labelFa: 'انتقال',
            labelEn: 'Transfer',
            methods: ['POST'],
            queryParams: [],
            visibleRoles: [],
            visibleUsers: [],
            requiredPermissions: [],
            channels: [],
            isDisabled: true,
            isComingSoon: false
         }
      ]
   };

   beforeEach(() => {
      jest.clearAllMocks();
      services.get.mockResolvedValue({} as never);
      pages.list.mockResolvedValue([
         { pageName: 'transfer', path: 'transfer', status: 'published' }
      ] as never);
      categories.upsert.mockResolvedValue(undefined);
      cache.deletePrefix.mockResolvedValue();
   });

   it('coordinates validation, bindings, persistence and invalidation', async () => {
      await expect(facade.save('metabank', 'payments', dto)).resolves.toEqual({
         ok: true
      });
      expect(services.get).toHaveBeenCalledWith('transfer-api');
      expect(widgetVersions.set).toHaveBeenCalledWith(
         'transfer-1.0.0',
         '1.0.0'
      );
      expect(bindings.upsert).toHaveBeenCalled();
      expect(categories.upsert).toHaveBeenCalled();
      expect(categories.upsert).toHaveBeenCalledWith(
         'metabank',
         'payments',
         expect.objectContaining({
            services: [
               expect.objectContaining({
                  isDisabled: true,
                  isComingSoon: false
               })
            ]
         })
      );
      expect(cache.deletePrefix).toHaveBeenCalledWith(
         'metabase:service-category:v3:metabank:'
      );
   });

   it('rejects a route without a published page', async () => {
      pages.list.mockResolvedValue([] as never);
      await expect(facade.save('metabank', 'payments', dto)).rejects.toEqual(
         expect.objectContaining({
            code: 'service_menu_page_required'
         })
      );
      expect(categories.upsert).not.toHaveBeenCalled();
   });

   it('accepts a widget feature route owned by a published parent page', async () => {
      const featureDto = {
         ...dto,
         services: [{ ...dto.services[0], route: 'transfer/contacts' }]
      };

      await expect(
         facade.save('metabank', 'payments', featureDto)
      ).resolves.toEqual({ ok: true });
      expect(consistency.withResolvedActive).toHaveBeenCalled();
   });
});
