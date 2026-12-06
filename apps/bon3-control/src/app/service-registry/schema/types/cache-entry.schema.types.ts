import { type HydratedDocument } from 'mongoose';
import type { CacheEntryEntity } from '../cache-entry.schema';

export type CacheEntryDocument = HydratedDocument<CacheEntryEntity>;
