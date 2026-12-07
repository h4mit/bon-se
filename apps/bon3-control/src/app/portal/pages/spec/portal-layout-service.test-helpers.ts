import { type PortalLayoutRepository } from '../repository/portal-layout.repository';
import { type PortalPageAdminRepository } from '../repository/portal-page-admin.repository';
import { PageCatalogService } from '../service/page-catalog.service';
import { PortalLayoutService } from '../service/portal-layout.service';
import { type RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { type RouteMetaRepository } from '../../routing/repository/route-meta.repository';

export function pageServicesFixture() {
   const actor = {
      type: 'control-user',
      id: '507f1f77bcf86cd799439011'
   } as const;
   const history = { recordPage: jest.fn() };
   const layouts = {
      save: jest.fn(),
      publish: jest.fn(),
      layout: jest.fn(),
      exists: jest.fn()
   };
   const pages = {
      delete: jest.fn(),
      list: jest.fn(),
      isPageInServiceMenu: jest.fn(),
      isPageInActionBar: jest.fn()
   };
   const routeMeta = { deletePage: jest.fn(), upsert: jest.fn() };
   const releases = { exists: jest.fn() };
   const cache = {
      deletePrefix: jest.fn()
   };
   const consistency = {
      withActive: jest.fn((_keys: unknown, work: () => Promise<unknown>) =>
         work()
      ),
      withResolvedActive: jest.fn(
         async (
            _keys: unknown,
            resolve: () => Promise<unknown>,
            work: () => Promise<unknown>
         ) => {
            await resolve();
            return work();
         }
      ),
      withResourceWrite: jest.fn(
         async (
            _key: unknown,
            resolve: () => Promise<unknown>,
            work: () => Promise<unknown>
         ) => {
            await resolve();
            return work();
         }
      ),
      deleteAtomic: jest.fn((_key: unknown, work: () => Promise<unknown>) =>
         work()
      )
   };

   function catalog() {
      return new PageCatalogService(
         pages as unknown as PortalPageAdminRepository,
         routeMeta as unknown as RouteMetaRepository,
         consistency as never,
         cache as unknown as RedisJsonCacheService,
         history as never
      );
   }

   function service(): PortalLayoutService {
      return new PortalLayoutService(
         layouts as unknown as PortalLayoutRepository,
         pages as unknown as PortalPageAdminRepository,
         routeMeta as unknown as RouteMetaRepository,
         releases as never,
         consistency as never,
         catalog(),
         history as never
      );
   }

   cache.deletePrefix.mockResolvedValue(undefined);
   layouts.layout.mockResolvedValue({ layout: 'grid', sections: [] });
   layouts.exists.mockResolvedValue(true);
   pages.list.mockResolvedValue([]);
   releases.exists.mockResolvedValue(true);
   return {
      actor,
      history,
      layouts,
      pages,
      routeMeta,
      cache,
      consistency,
      catalog,
      service
   };
}
