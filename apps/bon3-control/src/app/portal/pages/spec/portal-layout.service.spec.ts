import { pageServicesFixture } from './portal-layout-service.test-helpers';

describe('PortalLayoutService', () => {
   let fixture: ReturnType<typeof pageServicesFixture>;
   beforeEach(() => {
      fixture = pageServicesFixture();
   });
   it('invalidates the portal menu cache after saving a layout', async () => {
      const { actor, layouts, cache, service } = fixture;
      layouts.save.mockResolvedValue({ ok: true });

      await service().save(
         actor,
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
      const { actor, layouts, pages, service } = fixture;
      pages.list.mockResolvedValue([{ pageName: 'dashboard' }]);

      await expect(
         service().save(
            actor,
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
      const { actor, layouts, pages, cache, service } = fixture;
      pages.list.mockResolvedValue([
         { pageName: 'transfer', path: '/transfer/' }
      ]);
      pages.isPageInServiceMenu.mockResolvedValue(true);

      await expect(
         service().save(
            actor,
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
      const { actor, layouts, pages, service } = fixture;
      pages.list.mockResolvedValue([
         { pageName: 'transfer', path: '/transfer/' }
      ]);
      layouts.save.mockResolvedValue({ ok: true });

      await service().save(
         actor,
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
      const { actor, layouts, cache, service } = fixture;
      layouts.publish.mockRejectedValue(new Error('write_failed'));

      await expect(
         service().publish(actor, 'bon3', 'dashboard', 'legacy:0')
      ).rejects.toThrow('write_failed');
      expect(cache.deletePrefix).not.toHaveBeenCalled();
   });
});
