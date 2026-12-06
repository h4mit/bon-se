import type { CacheEntryEntity } from '../schema/index';

/** Persisted snapshots of rendered page schemas, keyed by render key. */
export abstract class RenderCacheRepository {
   abstract set(key: string, value: Record<string, unknown>): Promise<void>;

   abstract list(): Promise<CacheEntryEntity[]>;

   abstract clear(key: string): Promise<void>;
}
