import { type HydratedDocument } from 'mongoose';
import type { MicroserviceEntity } from '../microservice.schema';

export type MicroserviceDocument = HydratedDocument<MicroserviceEntity>;
