import { type HydratedDocument } from 'mongoose';
import type { ErrorLogEntity } from '../error-log.schema';

export type ErrorLogDocument = HydratedDocument<ErrorLogEntity>;
