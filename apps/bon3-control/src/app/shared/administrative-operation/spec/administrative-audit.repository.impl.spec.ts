import type { ClientSession, Model } from 'mongoose';
import { AdministrativeAuditRepositoryImpl } from '../repository/administrative-audit.repository.impl';
import type { AdministrativeAuditEntity } from '../schema/administrative-audit.schema';

describe('AdministrativeAuditRepositoryImpl', () => {
   it('persists only the internal actor reference in the supplied session', async () => {
      const model = {
         create: jest.fn().mockResolvedValue([])
      } as unknown as jest.Mocked<Model<AdministrativeAuditEntity>>;
      const repository = new AdministrativeAuditRepositoryImpl(model);
      const session = {} as ClientSession;

      await repository.append(
         {
            actor: {
               type: 'control-user',
               id: '507f1f77bcf86cd799439011'
            },
            action: 'page.publish',
            targetType: 'page',
            targetId: 'home',
            expectedRevision: 2,
            resultingRevision: 3
         },
         session
      );

      expect(model.create).toHaveBeenCalledWith(
         [
            {
               action: 'page.publish',
               targetType: 'page',
               targetId: 'home',
               expectedRevision: 2,
               resultingRevision: 3,
               actorType: 'control-user',
               actorId: '507f1f77bcf86cd799439011'
            }
         ],
         { session }
      );
   });
});
