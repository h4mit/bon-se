import type { HydratedDocument } from 'mongoose';
import type { AdministrativeAuditEntity } from '../administrative-audit.schema';

export type AdministrativeAuditDocument =
   HydratedDocument<AdministrativeAuditEntity>;
