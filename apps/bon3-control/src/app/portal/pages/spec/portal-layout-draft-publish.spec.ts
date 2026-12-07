import type { Model } from 'mongoose';
import type { PortalEntity, ServiceCategoryEntity } from '../../schema/index';
import type { PortalLayoutReleaseEnricher } from '../service/portal-layout-release.enricher';
import { PortalLayoutRepositoryImpl } from '../repository/portal-layout.repository.impl';

describe('PortalLayoutRepositoryImpl publish', () => {
   const draftSchema = { layout: 'mobile', sections: [{ type: 'hero' }] };
   const updateOne = jest.fn();
   const updateMany = jest.fn().mockResolvedValue({});
   let draftRevision: number | undefined;
   const model = {
      findOne: jest.fn(() =>
         Promise.resolve({
            portalName: 'bon3',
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
         repository.publish('bon3', 'dashboard', 'legacy:7')
      ).resolves.toEqual({
         ok: true,
         version: 4,
         draftRevision: 'legacy:8'
      });

      expect(updateOne).toHaveBeenCalledWith(
         {
            portalName: 'bon3',
            pages: {
               $elemMatch: {
                  pageName: 'dashboard',
                  draftId: null,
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
            $inc: { 'pages.$.version': 1, 'pages.$.draftRevision': 1 }
         })
      );
   });

   it('matches pages saved before draft revisions existed', async () => {
      draftRevision = undefined;

      await repository.publish('bon3', 'dashboard', 'legacy:0');

      expect(updateOne.mock.calls[0][0].pages.$elemMatch.draftRevision).toBe(
         null
      );
   });

   it('rejects a draft that changed meanwhile', async () => {
      draftRevision = 7;
      updateOne.mockResolvedValue({ matchedCount: 0 });

      await expect(
         repository.publish('bon3', 'dashboard', 'legacy:7')
      ).rejects.toMatchObject({ response: { message: 'page_changed' } });
      expect(updateMany).not.toHaveBeenCalled();
   });
});
