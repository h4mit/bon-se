import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { AuthClaims } from '@metabase-workspace/control/contracts';
import type { Connection } from 'mongoose';
import { ApplicationError } from '../../errors/application-error';
import {
   controlAdministrativeActor,
   revisionConflict
} from '../policy/administrative-operation.policy';
import { AdministrativeAuditRepository } from '../repository/administrative-audit.repository';
import type {
   AdministrativeAuditInput,
   AdministrativeRevisionWrite
} from '../types/administrative-operation.types';

@Injectable()
export class AdministrativeOperationService {
   constructor(
      @InjectConnection() private readonly connection: Connection,
      private readonly audits: AdministrativeAuditRepository
   ) {}

   execute<T>(
      claims: AuthClaims | undefined,
      audit: AdministrativeAuditInput,
      write: AdministrativeRevisionWrite<T>
   ): Promise<T> {
      const actor = controlAdministrativeActor(claims);
      const auditFailures = new Set<unknown>();
      return this.connection
         .transaction(async session => {
            const result = await write({
               expectedRevision: audit.expectedRevision,
               session,
               targetId: audit.targetId
            });
            if (result === null) {
               throw revisionConflict(audit.expectedRevision);
            }
            try {
               await this.audits.append(
                  {
                     ...audit,
                     actor,
                     resultingRevision: result.resultingRevision
                  },
                  session
               );
            } catch (cause) {
               auditFailures.add(cause);
               throw cause;
            }
            return result.value;
         })
         .catch(cause => {
            if (!auditFailures.has(cause)) {
               throw cause;
            }
            throw new ApplicationError(
               'administrative_audit_failed',
               'internal',
               {
                  cause,
                  diagnostics: {
                     boundary: 'application',
                     component: 'administrative-operation',
                     operation: audit.action,
                     failureKind: 'audit_write_failed',
                     retryable: true
                  }
               }
            );
         });
   }
}
