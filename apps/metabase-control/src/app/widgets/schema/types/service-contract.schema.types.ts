import { type HydratedDocument } from 'mongoose';
import type { ServiceContractEntity } from '../service-contract.schema';

export type ServiceContractDocument = HydratedDocument<ServiceContractEntity>;
