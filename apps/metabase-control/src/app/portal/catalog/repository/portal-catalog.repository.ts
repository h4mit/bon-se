import type { PortalCatalog } from '@metabase-workspace/control/contracts';
import type { PortalEntity } from '../../schema/index';

/**
 * Portal records. Names are matched case-insensitively so legacy mixed-case
 * records resolve by their canonical (lower-case) route name; callers pass
 * an already validated, normalized name.
 */
export abstract class PortalCatalogRepository {
   /** Every portal except the internal `default` one, including archived portals. */
   abstract list(): Promise<PortalEntity[]>;

   abstract findByName(portalName: string): Promise<PortalEntity | null>;

   abstract exists(portalName: string): Promise<boolean>;

   /** The active portal serving a normalized hostname. */
   abstract findActiveByDomain(hostname: string): Promise<PortalEntity | null>;

   /** True when another portal already serves one of `domains`. */
   abstract isDomainTaken(
      portalName: string,
      domains: readonly string[]
   ): Promise<boolean>;

   /** Creates or replaces the catalog fields, keeping existing pages. */
   abstract save(portal: PortalCatalog): Promise<void>;

   /** Deletes a portal only when no related records remain. */
   abstract deleteEmpty(portalName: string): Promise<boolean>;

   /** False when the portal does not exist. */
   abstract setFavicon(portalName: string, assetId: string): Promise<boolean>;
}
