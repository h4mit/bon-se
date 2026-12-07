import type { Model } from 'mongoose';
import type { PortalEntity, ServiceCategoryEntity } from '../../schema/index';
import type { PortalLayoutReleaseEnricher } from '../service/portal-layout-release.enricher';
import { PortalLayoutRepositoryImpl } from '../repository/portal-layout.repository.impl';

describe('PortalLayoutRepositoryImpl draft save', () => {
   const schema = { layout: 'mobile', sections: [] };
   const page = (status: 'draft' | 'published' | 'inactive') => ({
      pageName: 'dashboard',
      path: 'dashboard',
      icon: 'old-icon',
      iconType: undefined as 'static' | 'lottie' | undefined,
      status,
      version: 3,
      draftSchema: schema,
      publishedSchema: schema
   });
   const updateOne = jest.fn().mockResolvedValue({ matchedCount: 1 });
   let current: ReturnType<typeof page> | undefined;
   const model = {
      findOne: jest.fn(() =>
         Promise.resolve({
            portalName: 'bon3',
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

         await repository.save('bon3', 'dashboard', schema, 'legacy:0');

         expect(updateOne).toHaveBeenCalledWith(
            {
               portalName: 'bon3',
               pages: {
                  $elemMatch: {
                     pageName: 'dashboard',
                     draftId: null,
                     draftRevision: null
                  }
               }
            },
            {
               $set: {
                  'pages.$.draftSchema': schema,
                  'pages.$.widgets': []
               },
               $inc: { 'pages.$.draftRevision': 1 },
               $addToSet: { routes: '/bon3/dashboard' }
            }
         );
         expect(current?.status).toBe(status);
      }
   );

   it('creates a new page as a draft', async () => {
      current = undefined;

      await repository.save('bon3', 'dashboard', schema, null);

      expect(updateOne).toHaveBeenCalledWith(
         { portalName: 'bon3', 'pages.pageName': { $ne: 'dashboard' } },
         expect.objectContaining({
            $push: {
               pages: expect.objectContaining({
                  pageName: 'dashboard',
                  iconType: 'static',
                  status: 'draft'
               })
            },
            $addToSet: { routes: '/bon3/dashboard' }
         })
      );
   });
   it('reports concurrent creation or deletion instead of silently succeeding', async () => {
      current = undefined;
      updateOne.mockResolvedValueOnce({ matchedCount: 0 });
      await expect(
         repository.save('bon3', 'dashboard', schema, null)
      ).rejects.toThrow('page_changed');
   });

   it('updates only the supplied page metadata', async () => {
      current = page('published');
      await repository.save('bon3', 'dashboard', schema, 'legacy:0', {
         labelFa: 'خانه جدید',
         layout: 'mobile',
         sections: []
      } as never);
      expect(updateOne.mock.calls[0][1].$set).toEqual({
         'pages.$.draftSchema': schema,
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

      await repository.save('bon3', 'dashboard', schema, 'legacy:0', {
         icon: 'animated-asset',
         iconType: 'lottie'
      });
      expect(updateOne.mock.calls[0][1].$set).toMatchObject({
         'pages.$.icon': 'animated-asset',
         'pages.$.iconType': 'lottie'
      });

      await repository.save('bon3', 'dashboard', schema, 'legacy:0', {
         icon: 'new-static-icon'
      });
      expect(updateOne.mock.calls[1][1].$set).toMatchObject({
         'pages.$.icon': 'new-static-icon',
         'pages.$.iconType': 'static'
      });
   });
});
