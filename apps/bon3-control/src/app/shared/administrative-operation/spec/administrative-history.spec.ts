import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Model } from 'mongoose';
import type { AuthClaims } from '@bon3/control-contracts';
import { AdministrativeHistoryController } from '../controller/administrative-history.controller';
import { AdministrativeHistoryQueryDto } from '../dto/administrative-history-query.dto';
import type { AdministrativeAuditEntity } from '../schema/administrative-audit.schema';
import { AdministrativeHistoryService } from '../service/administrative-history.service';
import { PERMISSIONS_KEY } from '../../../auth/access/decorator/permissions.decorator';

describe('administrative history', () => {
   it('requires an internal administrator for search', () => {
      expect(
         Reflect.getMetadata(
            PERMISSIONS_KEY,
            AdministrativeHistoryController.prototype.search
         )
      ).toEqual(['admin.manage']);
   });

   it.each([
      { actorId: { anything: true } },
      { before: 'invalid' },
      { action: [] },
      { secret: 'ignored' }
   ])('rejects malformed or unknown search fields', async input => {
      const query = plainToInstance(AdministrativeHistoryQueryDto, input);
      expect(
         await validate(query, { whitelist: true, forbidNonWhitelisted: true })
      ).not.toHaveLength(0);
   });

   it('rejects a missing internal actor before performing a mutation', async () => {
      const write = jest.fn();
      const service = new AdministrativeHistoryService(
         {} as Model<AdministrativeAuditEntity>
      );
      await expect(
         service.controlUserChange(undefined, 'user.create', write)
      ).rejects.toMatchObject({ code: 'administrative_actor_invalid' });
      expect(write).not.toHaveBeenCalled();
   });

   it('writes only actor and target identifiers within the active transaction', async () => {
      const session = {};
      const create = jest.fn().mockResolvedValue([]);
      const model = {
         create,
         db: { transaction: (work: (arg: object) => unknown) => work(session) }
      };
      const service = new AdministrativeHistoryService(
         model as unknown as Model<AdministrativeAuditEntity>
      );
      const claims = {
         authSource: 'control',
         subject: '507f1f77bcf86cd799439011',
         phone: 'synthetic-phone'
      } as AuthClaims;
      await service.controlUserChange(claims, 'user.reset-password', () =>
         Promise.resolve({ id: 'target', phone: 'synthetic-target' })
      );
      expect(create).toHaveBeenCalledWith(
         [
            {
               action: 'user.reset-password',
               actorId: claims.subject,
               actorType: 'control-user',
               targetId: 'target',
               targetType: 'control-user',
               requestId: undefined
            }
         ],
         { session }
      );
   });
});
