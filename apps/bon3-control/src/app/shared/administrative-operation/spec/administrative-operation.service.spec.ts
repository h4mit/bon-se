import type { Connection, ClientSession } from 'mongoose';
import type { ApplicationError } from '../../errors/application-error';
import type { AdministrativeAuditRepository } from '../repository/administrative-audit.repository';
import { AdministrativeOperationService } from '../service/administrative-operation.service';

describe('AdministrativeOperationService', () => {
   const session = {} as ClientSession;
   const connection = {
      transaction: jest.fn(callback => Promise.resolve(callback(session)))
   } as unknown as jest.Mocked<Connection>;
   const audits = {
      append: jest.fn()
   } as unknown as jest.Mocked<AdministrativeAuditRepository>;
   const service = new AdministrativeOperationService(connection, audits);
   const claims = {
      authSource: 'control' as const,
      subject: '507f1f77bcf86cd799439011',
      phone: '09121234567',
      roles: ['admin'],
      permissions: ['pages.write'],
      exp: 1
   };
   const audit = {
      action: 'page.publish',
      targetType: 'page',
      targetId: 'home',
      portalName: 'retail',
      expectedRevision: 2
   };

   beforeEach(() => {
      jest.clearAllMocks();
      audits.append.mockResolvedValue(undefined);
      connection.transaction.mockImplementation(callback =>
         Promise.resolve(callback(session))
      );
   });

   it('commits the write and minimal audit in one session', async () => {
      const write = jest.fn().mockResolvedValue({
         value: { version: 3 },
         resultingRevision: 3
      });

      await expect(service.execute(claims, audit, write)).resolves.toEqual({
         version: 3
      });
      expect(write).toHaveBeenCalledWith({
         expectedRevision: 2,
         session,
         targetId: 'home'
      });
      expect(audits.append).toHaveBeenCalledWith(
         {
            ...audit,
            resultingRevision: 3,
            actor: {
               type: 'control-user',
               id: '507f1f77bcf86cd799439011'
            }
         },
         session
      );
   });

   it('does not audit a failed write', async () => {
      const write = jest.fn().mockRejectedValue(new Error('permission_denied'));

      await expect(service.execute(claims, audit, write)).rejects.toThrow(
         'permission_denied'
      );
      expect(audits.append).not.toHaveBeenCalled();
   });

   it('fails the transaction with a stable error when audit persistence fails', async () => {
      audits.append.mockRejectedValue(new Error('database unavailable'));

      await expect(
         service.execute(
            claims,
            audit,
            jest.fn().mockResolvedValue({
               value: undefined,
               resultingRevision: 3
            })
         )
      ).rejects.toMatchObject({
         code: 'administrative_audit_failed',
         category: 'internal'
      } as ApplicationError);
   });

   it('preserves transient audit errors so the transaction can retry', async () => {
      const transient = Object.assign(new Error('transient audit failure'), {
         hasErrorLabel: (label: string) => label === 'TransientTransactionError'
      });
      const write = jest.fn().mockResolvedValue({
         value: { version: 3 },
         resultingRevision: 3
      });
      audits.append
         .mockRejectedValueOnce(transient)
         .mockResolvedValueOnce(undefined);
      connection.transaction.mockImplementation(async callback => {
         try {
            return await callback(session);
         } catch (cause) {
            if (
               cause instanceof Error &&
               'hasErrorLabel' in cause &&
               typeof cause.hasErrorLabel === 'function' &&
               cause.hasErrorLabel('TransientTransactionError')
            ) {
               return callback(session);
            }
            throw cause;
         }
      });

      await expect(service.execute(claims, audit, write)).resolves.toEqual({
         version: 3
      });
      expect(write).toHaveBeenCalledTimes(2);
      expect(audits.append).toHaveBeenCalledTimes(2);
   });

   it('does not add a second audit when a retry is rejected as stale', async () => {
      const write = jest
         .fn()
         .mockResolvedValueOnce({
            value: { version: 3 },
            resultingRevision: 3
         })
         .mockResolvedValueOnce(null);

      await service.execute(claims, audit, write);
      await expect(service.execute(claims, audit, write)).rejects.toMatchObject(
         {
            code: 'revision_conflict',
            category: 'conflict',
            details: { expectedRevision: 2 }
         } as ApplicationError
      );
      expect(audits.append).toHaveBeenCalledTimes(1);
   });

   it('rejects an unauthenticated actor before opening a transaction', () => {
      expect(() => service.execute(undefined, audit, jest.fn())).toThrow(
         expect.objectContaining({
            code: 'administrative_actor_invalid',
            category: 'unauthorized'
         }) as ApplicationError
      );
      expect(connection.transaction).not.toHaveBeenCalled();
   });
});
