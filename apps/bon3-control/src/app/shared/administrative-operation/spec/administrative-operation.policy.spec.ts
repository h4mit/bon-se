import type { ApplicationError } from '../../errors/application-error';
import {
   controlAdministrativeActor,
   revisionConflict
} from '../policy/administrative-operation.policy';

describe('administrative operation policy', () => {
   it('returns the server-authenticated control user without PII', () => {
      expect(
         controlAdministrativeActor({
            authSource: 'control',
            subject: '507f1f77bcf86cd799439011',
            phone: '09121234567',
            roles: ['admin'],
            permissions: [],
            exp: 1
         })
      ).toEqual({
         type: 'control-user',
         id: '507f1f77bcf86cd799439011'
      });
   });

   it('rejects an actor not supplied by the control identity boundary', () => {
      expect(() =>
         controlAdministrativeActor({
            authSource: 'portal',
            subject: '507f1f77bcf86cd799439011',
            phone: '09121234567',
            roles: [],
            permissions: [],
            exp: 1
         })
      ).toThrow(
         expect.objectContaining({
            code: 'administrative_actor_invalid',
            category: 'unauthorized'
         }) as ApplicationError
      );
   });

   it('creates the stable conflict contract without persistence details', () => {
      expect(revisionConflict(4)).toMatchObject({
         code: 'revision_conflict',
         category: 'conflict',
         details: { expectedRevision: 4 }
      } as ApplicationError);
   });
});
