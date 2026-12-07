import { pageServicesFixture } from './portal-layout-service.test-helpers';

describe('Page catalog and route changes', () => {
   let fixture: ReturnType<typeof pageServicesFixture>;
   beforeEach(() => {
      fixture = pageServicesFixture();
   });
   it.each([
      ['isPageInServiceMenu', 'page_used_in_service_menu'],
      ['isPageInActionBar', 'page_used_in_action_bar']
   ] as const)(
      'rejects deletion when %s reports a reference',
      async (check, code) => {
         const { actor, pages, catalog } = fixture;
         pages.list.mockResolvedValueOnce([
            { pageName: 'transfer', path: 'money-transfer' }
         ]);
         pages.isPageInServiceMenu.mockResolvedValue(false);
         pages.isPageInActionBar.mockResolvedValue(false);
         pages[check].mockResolvedValueOnce(true);

         await expect(
            catalog().deletePage(actor, 'bon3', 'transfer', 'legacy:0')
         ).rejects.toMatchObject({ response: { message: code } });
         expect(pages.delete).not.toHaveBeenCalled();
      }
   );

   it('deletes route metadata after deleting an unreferenced page', async () => {
      const { actor, pages, routeMeta, catalog } = fixture;
      pages.list.mockResolvedValueOnce([
         { pageName: 'transfer', path: 'money-transfer' }
      ]);
      pages.isPageInServiceMenu.mockResolvedValueOnce(false);
      pages.isPageInActionBar.mockResolvedValueOnce(false);

      await catalog().deletePage(actor, 'bon3', 'transfer', 'legacy:0');

      expect(pages.delete).toHaveBeenCalledWith('bon3', 'transfer', 'legacy:0');
      expect(routeMeta.deletePage).toHaveBeenCalledWith('bon3', 'transfer');
   });

   it('coordinates route metadata writes with page deletion', async () => {
      const { actor, routeMeta, consistency, service } = fixture;
      await service().upsertRouteMeta(
         actor,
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
      const { actor, layouts, routeMeta, service } = fixture;
      layouts.exists.mockResolvedValueOnce(false);

      await expect(
         service().upsertRouteMeta(
            actor,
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
      const { actor, pages, routeMeta, catalog } = fixture;
      pages.list
         .mockResolvedValueOnce([{ pageName: 'transfer', path: '/transfer/' }])
         .mockResolvedValueOnce([]);
      pages.isPageInServiceMenu.mockResolvedValueOnce(false);
      pages.isPageInActionBar.mockResolvedValueOnce(false);
      routeMeta.deletePage
         .mockRejectedValueOnce(new Error('metadata_delete_failed'))
         .mockResolvedValueOnce(undefined);
      const subject = catalog();

      await expect(
         subject.deletePage(actor, 'bon3', 'transfer', 'legacy:0')
      ).rejects.toThrow('metadata_delete_failed');
      await expect(
         subject.deletePage(actor, 'bon3', 'transfer', 'legacy:0')
      ).resolves.toEqual({
         ok: true
      });

      expect(pages.delete).toHaveBeenCalledTimes(1);
      expect(routeMeta.deletePage).toHaveBeenCalledTimes(2);
   });
});
