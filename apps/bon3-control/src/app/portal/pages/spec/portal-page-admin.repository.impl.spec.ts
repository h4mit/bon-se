import { PortalPageAdminRepositoryImpl } from '../repository/portal-page-admin.repository.impl';

describe('PortalPageAdminRepositoryImpl references', () => {
   const portalModel = {
      exists: jest.fn(),
      findOne: jest.fn(),
      updateOne: jest.fn()
   };
   const serviceCategoryModel = {
      exists: jest.fn(),
      updateMany: jest.fn()
   };
   const repository = new PortalPageAdminRepositoryImpl(
      portalModel as never,
      serviceCategoryModel as never
   );

   beforeEach(() => jest.resetAllMocks());

   it('checks draft, published and legacy page widget references', async () => {
      portalModel.exists.mockResolvedValueOnce({ _id: 'portal' });

      await expect(repository.isWidgetInUse('payments')).resolves.toBe(true);
      expect(portalModel.exists).toHaveBeenCalledWith({
         $or: [
            { 'pages.widgets': 'payments' },
            { 'pages.draftSchema.sections.items.widgetId': 'payments' },
            { 'pages.publishedSchema.sections.items.widgetId': 'payments' }
         ]
      });
   });

   it('checks page action references in draft and published schemas', async () => {
      portalModel.exists.mockResolvedValueOnce({ _id: 'portal' });

      await expect(
         repository.isPageInActionBar('bon3', 'transfer')
      ).resolves.toBe(true);
      expect(portalModel.exists).toHaveBeenCalledWith({
         portalName: 'bon3',
         pages: {
            $elemMatch: {
               pageName: { $ne: 'transfer' },
               $or: [
                  { 'draftSchema.actionBar.logo.pageName': 'transfer' },
                  { 'draftSchema.actionBar.left.pageName': 'transfer' },
                  { 'draftSchema.actionBar.right.pageName': 'transfer' },
                  { 'publishedSchema.actionBar.logo.pageName': 'transfer' },
                  { 'publishedSchema.actionBar.left.pageName': 'transfer' },
                  { 'publishedSchema.actionBar.right.pageName': 'transfer' }
               ]
            }
         }
      });
   });

   it.each(['/transfer', '/transfer/', 'transfer/contacts'])(
      'checks the stored route form %s when deleting a page',
      async storedRoute => {
         serviceCategoryModel.exists.mockImplementationOnce(query => {
            const route = (query as { 'services.route': { $regex: RegExp } })[
               'services.route'
            ].$regex;
            return Promise.resolve(
               route.test(storedRoute) ? { _id: 'category' } : null
            );
         });

         await expect(
            repository.isPageInServiceMenu('bon3', ['transfer'])
         ).resolves.toBe(true);
         expect(serviceCategoryModel.exists).toHaveBeenCalledWith({
            portalName: 'bon3',
            'services.route': {
               $regex: /^\/?(?:transfer)(?:\/|$)/
            }
         });
      }
   );

   it('deletes only the page after references have been validated', async () => {
      portalModel.findOne.mockResolvedValueOnce({
         pages: [{ pageName: 'transfer', path: 'money-transfer' }]
      });

      portalModel.updateOne.mockResolvedValueOnce({ matchedCount: 1 });
      await repository.delete('bon3', 'transfer', 'legacy:0');

      expect(portalModel.updateOne).toHaveBeenCalledWith(
         {
            portalName: 'bon3',
            pages: {
               $elemMatch: {
                  pageName: 'transfer',
                  draftId: null,
                  draftRevision: null
               }
            }
         },
         {
            $pull: {
               pages: {
                  pageName: 'transfer',
                  draftId: null,
                  draftRevision: null
               }
            }
         }
      );
      expect(serviceCategoryModel.updateMany).not.toHaveBeenCalled();
   });
});
