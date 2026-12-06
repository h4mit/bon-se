import type { VersionEntity } from '../schema/index';

/** Deployed version of each named platform component. */
export abstract class ComponentVersionRepository {
   abstract set(name: string, version: string): Promise<void>;

   abstract list(): Promise<VersionEntity[]>;
}
