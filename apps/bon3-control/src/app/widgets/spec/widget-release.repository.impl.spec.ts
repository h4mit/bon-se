import type { Model } from 'mongoose';
import { WidgetReleaseRepositoryImpl } from '../repository/widget-release.repository.impl';
import type { WidgetReleaseEntity } from '../schema/index';

describe('WidgetReleaseRepositoryImpl public asset URLs', () => {
   const exec = jest.fn();
   const lean = jest.fn(() => ({ exec }));
   const sort = jest.fn(() => ({ lean }));
   const find = jest.fn(() => ({ sort }));
   const findOne = jest.fn(() => ({ lean }));
   const updateOne = jest.fn();
   const updateMany = jest.fn();
   const model = {
      find,
      findOne,
      updateOne,
      updateMany
   } as unknown as Model<WidgetReleaseEntity>;
   const repository = new WidgetReleaseRepositoryImpl(model);

   beforeEach(() => jest.clearAllMocks());

   it('rebuilds BFF URLs from artifact keys for existing releases', async () => {
      exec.mockResolvedValueOnce([
         {
            widgetId: 'payment',
            version: '1.0.0',
            artifactKey: 'widget-en-id',
            buildUrl: 'https://old-control.example/api/assets/widget-en-id',
            artifactKeyFa: 'widget-fa-id',
            buildUrlFa: 'https://old-control.example/api/assets/widget-fa-id',
            metadataArtifactKey: 'widget-metadata-id',
            metadataUrl:
               'https://old-control.example/api/assets/widget-metadata-id'
         }
      ]);

      await expect(repository.list()).resolves.toEqual([
         expect.objectContaining({
            buildUrl: '/api/assets/widget-en-id',
            buildUrlFa: '/api/assets/widget-fa-id',
            metadataUrl: '/api/assets/widget-metadata-id'
         })
      ]);
   });

   it('leaves the current channel holder alone when the target is missing', async () => {
      updateOne.mockResolvedValueOnce({ matchedCount: 0 });

      await expect(
         repository.setChannel('payment', '9.9.9', 'stable')
      ).resolves.toBe(false);
      expect(updateMany).not.toHaveBeenCalled();
   });

   it('promotes the target before demoting the other channel holders', async () => {
      updateOne.mockResolvedValueOnce({ matchedCount: 1 });

      await expect(
         repository.setChannel('payment', '1.1.0', 'stable')
      ).resolves.toBe(true);
      expect(updateOne).toHaveBeenCalledWith(
         { widgetId: 'payment', version: '1.1.0' },
         { $set: { channel: 'stable' } }
      );
      expect(updateMany).toHaveBeenCalledWith(
         { widgetId: 'payment', channel: 'stable', version: { $ne: '1.1.0' } },
         { $set: { channel: 'canary' } }
      );
      expect(updateOne.mock.invocationCallOrder[0]).toBeLessThan(
         updateMany.mock.invocationCallOrder[0]
      );
   });

   it('preserves an external URL when no BFF artifact key exists', async () => {
      exec.mockResolvedValueOnce({
         widgetId: 'external-payment',
         version: '1.0.0',
         artifactKey: '',
         buildUrl: 'https://cdn.example/payment.js',
         artifactKeyFa: '',
         buildUrlFa: '',
         metadataArtifactKey: '',
         metadataUrl: ''
      });

      await expect(
         repository.get('external-payment', '1.0.0')
      ).resolves.toEqual(
         expect.objectContaining({
            buildUrl: 'https://cdn.example/payment.js'
         })
      );
   });
});
