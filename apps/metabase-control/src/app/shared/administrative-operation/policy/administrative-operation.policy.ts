import type { AuthClaims } from '@metabase-workspace/control/contracts';
import { ApplicationError } from '../../errors/application-error';
import type { AdministrativeActor } from '../types/administrative-operation.types';

const CONTROL_USER_ID = /^[a-f\d]{24}$/i;

export function controlAdministrativeActor(
   claims: AuthClaims | undefined
): AdministrativeActor {
   if (
      claims?.authSource !== 'control' ||
      !claims.subject ||
      !CONTROL_USER_ID.test(claims.subject)
   ) {
      throw new ApplicationError(
         'administrative_actor_invalid',
         'unauthorized'
      );
   }
   return { type: 'control-user', id: claims.subject };
}

export function revisionConflict(expectedRevision: number): ApplicationError {
   return new ApplicationError('revision_conflict', 'conflict', {
      details: { expectedRevision }
   });
}
