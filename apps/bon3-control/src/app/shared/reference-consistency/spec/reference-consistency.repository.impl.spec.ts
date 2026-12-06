import { ReferenceConsistencyRepositoryImpl } from '../repository/reference-consistency.repository.impl';

describe('ReferenceConsistencyRepositoryImpl deletion ownership', () => {
   it('does not finalize a newer deletion with a stale operation ID', async () => {
      const work = jest.fn();
      const model = {
         findOne: jest.fn(() => ({
            lean: () =>
               Promise.resolve({
                  key: 'widget:payments',
                  state: 'deleting',
                  operationId: 'version-2-deletion'
               })
         })),
         updateOne: jest.fn()
      };
      const connection = {
         transaction: (callback: () => Promise<unknown>) => callback()
      };
      const repository = new ReferenceConsistencyRepositoryImpl(
         connection as never,
         model as never
      );

      await expect(
         repository.finishDeletion(
            'widget:payments',
            'version-1-deletion',
            'active',
            work
         )
      ).rejects.toMatchObject({
         response: { message: 'resource_deletion_changed' }
      });
      expect(model.updateOne).not.toHaveBeenCalled();
      expect(work).not.toHaveBeenCalled();
   });
});
