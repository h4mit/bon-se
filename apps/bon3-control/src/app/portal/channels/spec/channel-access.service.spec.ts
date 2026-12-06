import type { Model } from 'mongoose';
import { ChannelAccessService } from '../service/channel-access.service';
import { ChannelRepositoryImpl } from '../repository/channel.repository.impl';
import type { ChannelEntity } from '../../schema/index';

describe('ChannelAccessService', () => {
   const lean = jest.fn();
   const findOne = jest.fn(() => ({ lean }));
   const access = new ChannelAccessService(
      new ChannelRepositoryImpl({ findOne } as unknown as Model<ChannelEntity>)
   );

   beforeEach(() => jest.clearAllMocks());

   it('does not derive portal authentication from legacy channel fields', async () => {
      lean.mockResolvedValue({
         channel: 'android',
         enabled: true,
         allowedOrigins: [],
         requiresAuth: true,
         allowedRoles: ['customer'],
         allowedPermissions: ['pages.read'],
         maxSessionMinutes: 15
      });

      await expect(access.assertAccess('android', undefined)).resolves.toEqual({
         channel: 'android',
         enabled: true,
         allowedOrigins: []
      });
   });

   it('continues to enforce the channel origin boundary', async () => {
      lean.mockResolvedValue({
         channel: 'web',
         enabled: true,
         allowedOrigins: ['https://portal.example.ir']
      });

      await expect(
         access.assertAccess('web', 'https://attacker.example')
      ).rejects.toThrow('channel_origin_denied');
   });
});
