import type { ClientSession } from 'mongoose';
import type { AdministrativeAuditRecord } from '../types/administrative-operation.types';

export abstract class AdministrativeAuditRepository {
   abstract append(
      record: AdministrativeAuditRecord,
      session: ClientSession
   ): Promise<void>;
}
