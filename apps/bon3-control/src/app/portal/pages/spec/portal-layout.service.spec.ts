import { type PortalLayoutRepository } from '../repository/portal-layout.repository';
import { type PortalPageAdminRepository } from '../repository/portal-page-admin.repository';
import { PortalLayoutService } from '../service/portal-layout.service';
import { type RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { type RouteMetaRepository } from '../../routing/repository/route-meta.repository';

describe('PortalLayoutService', () => {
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
      withActive: jest.fn((_keys, work) => work()),
      withResolvedActive: jest.fn(async (_keys, resolve, work) => {
         await resolve();
         return work();
      }),
      withResourceWrite: jest.fn(async (_key, resolve, work) => {
         await resolve();
         return work();
      }),
      deleteAtomic: jest.fn((_key, work) => work())
   };

   function service(): PortalLayoutService {
      return new PortalLayoutService(
         layouts as unknown as PortalLayoutRepository,
         pages as unknown as PortalPageAdminRepository,
         routeMeta as unknown as RouteMetaRepository,
         releases as never,
         consistency as never,
         cache as unknown as RedisJsonCacheService
      );
   }

   beforeEach(() => {
      jest.resetAllMocks();
      cache.deletePrefix.mockResolvedValue(undefined);
      consistency.withActive.mockImplementation((_keys, work) => work());
      consistency.withResolvedActive.mockImplementation(
         async (_keys, resolve, work) => {
            await resolve();
            return work();
         }
      );
      consistency.withResourceWrite.mockImplementation(
         async (_key, resolve, work) => {
            await resolve();
            return work();
         }
      );
      consistency.deleteAtomic.mockImplementation((_key, work) => work());
      layouts.layout.mockResolvedValue({ layout: 'grid', sections: [] });
      layouts.exists.mockResolvedValue(true);
      pages.list.mockResolvedValue([]);
      releases.exists.mockResolvedValue(true);
   });

   it.each([
      ['isPageInServiceMenu', 'page_used_in_service_menu'],
      ['isPageInActionBar', 'page_used_in_action_bar']
   ] as const)(
      'rejects deletion when %s reports a reference',
      async (check, code) => {
         pages.list.mockResolvedValueOnce([
            { pageName: 'transfer', path: 'money-transfer' }
         ]);
         pages.isPageInServiceMenu.mockResolvedValue(false);
         pages.isPageInActionBar.mockResolvedValue(false);
         pages[check].mockResolvedValueOnce(true);

         await expect(
            service().deletePage('bon3', 'transfer', 'legacy:0')
         ).rejects.toMatchObject({ response: { message: code } });
         expect(pages.delete).not.toHaveBeenCalled();
      }
   );

   it('deletes route metadata after deleting an unreferenced page', async () => {
      pages.list.mockResolvedValueOnce([
         { pageName: 'transfer', path: 'money-transfer' }
      ]);
      pages.isPageInServiceMenu.mockResolvedValueOnce(false);
      pages.isPageInActionBar.mockResolvedValueOnce(false);

      await service().deletePage('bon3', 'transfer', 'legacy:0');

      expect(pages.delete).toHaveBeenCalledWith('bon3', 'transfer', 'legacy:0');
      expect(routeMeta.deletePage).toHaveBeenCalledWith('bon3', 'transfer');
   });

   it('coordinates route metadata writes with page deletion', async () => {
      await service().upsertRouteMeta(
         'bon3',
         'fa',
         'transfer',
         '/fa/bon3/transfer',
         { title: 'Transfer' }
      );

      expect(consistency.withActive).toHaveBeenCalledWith(
         ['page:bon3:transfer'],
         expect.any(Function)
      );
      expect(routeMeta.upsert).toHaveBeenCalledWith(
         { portalName: 'bon3', lang: 'fa', pageName: 'transfer' },
         '/fa/bon3/transfer',
         { title: 'Transfer' }
      );
   });

   it('does not create route metadata for a missing page', async () => {
      layouts.exists.mockResolvedValueOnce(false);

      await expect(
         service().upsertRouteMeta(
            'bon3',
            'fa',
            'missing',
            '/fa/bon3/missing',
            {}
         )
      ).rejects.toMatchObject({ response: { message: 'page_not_found' } });
      expect(routeMeta.upsert).not.toHaveBeenCalled();
   });

   it('resumes route metadata cleanup when retrying a partially deleted page', async () => {
      pages.list
         .mockResolvedValueOnce([{ pageName: 'transfer', path: '/transfer/' }])
         .mockResolvedValueOnce([]);
      pages.isPageInServiceMenu.mockResolvedValueOnce(false);
      pages.isPageInActionBar.mockResolvedValueOnce(false);
      routeMeta.deletePage
         .mockRejectedValueOnce(new Error('metadata_delete_failed'))
         .mockResolvedValueOnce(undefined);
      const subject = service();

      await expect(
         subject.deletePage('bon3', 'transfer', 'legacy:0')
      ).rejects.toThrow('metadata_delete_failed');
      await expect(
         subject.deletePage('bon3', 'transfer', 'legacy:0')
      ).resolves.toEqual({
         ok: true
      });

      expect(pages.delete).toHaveBeenCalledTimes(1);
      expect(routeMeta.deletePage).toHaveBeenCalledTimes(2);
   });

   it('invalidates the portal menu cache after saving a layout', async () => {
      layouts.save.mockResolvedValue({ ok: true });

      await service().save(
         'bon3',
         'dashboard',
         { layout: 'grid', sections: [] },
         { labelEn: 'Dashboard' },
         'legacy:0'
      );

      expect(layouts.save).toHaveBeenCalledWith(
         'bon3',
         'dashboard',
         { layout: 'grid', sections: [] },
         'legacy:0',
         { labelEn: 'Dashboard' }
      );
      expect(cache.deletePrefix).toHaveBeenCalledWith(
         'bon3:service-category:v3:bon3:'
      );
   });

   it('validates the page targeted by the action-bar logo', async () => {
      pages.list.mockResolvedValue([{ pageName: 'dashboard' }]);

      await expect(
         service().save(
            'bon3',
            'dashboard',
            {
               layout: 'grid',
               sections: [],
               actionBar: {
                  logo: {
                     url: '/logo.svg',
                     type: 'static',
                     pageName: 'missing'
                  }
               }
            },
            {},
            'legacy:0'
         )
      ).rejects.toMatchObject({
         response: { message: 'page_action_target_not_found' }
      });
      expect(layouts.save).not.toHaveBeenCalled();
   });

   it('rejects changing a path that a service menu still references', async () => {
      pages.list.mockResolvedValue([
         { pageName: 'transfer', path: '/transfer/' }
      ]);
      pages.isPageInServiceMenu.mockResolvedValue(true);

      await expect(
         service().save(
            'bon3',
            'transfer',
            { layout: 'grid', sections: [] },
            { path: '/new-transfer/' },
            'legacy:0'
         )
      ).rejects.toMatchObject({
         response: { message: 'page_used_in_service_menu' }
      });
      expect(layouts.save).not.toHaveBeenCalled();
      expect(cache.deletePrefix).not.toHaveBeenCalled();
   });

   it('allows an unchanged normalized path', async () => {
      pages.list.mockResolvedValue([
         { pageName: 'transfer', path: '/transfer/' }
      ]);
      layouts.save.mockResolvedValue({ ok: true });

      await service().save(
         'bon3',
         'transfer',
         { layout: 'grid', sections: [] },
         { path: 'transfer' },
         'legacy:0'
      );

      expect(pages.isPageInServiceMenu).not.toHaveBeenCalled();
      expect(layouts.save).toHaveBeenCalled();
   });

   it('does not invalidate cache when the write fails', async () => {
      layouts.publish.mockRejectedValue(new Error('write_failed'));

      await expect(
         service().publish('bon3', 'dashboard', 'legacy:0')
      ).rejects.toThrow('write_failed');
      expect(cache.deletePrefix).not.toHaveBeenCalled();
   });
});
