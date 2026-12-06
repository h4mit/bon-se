import { type HydratedDocument } from 'mongoose';
import type { VersionEntity } from '../version.schema';

export type VersionDocument = HydratedDocument<VersionEntity>;
