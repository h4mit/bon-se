import type { ServiceCategoryPayload } from '../types/service-category.repository.types';
import type { ServiceCategoryEntity } from '../../schema/index';

/** Service menu categories of a portal, ordered by `order` then `key`. */
export abstract class ServiceCategoryRepository {
   /** Every category, including inactive ones. */
   abstract listAll(portalName: string): Promise<ServiceCategoryEntity[]>;

   abstract listActive(portalName: string): Promise<ServiceCategoryEntity[]>;

   abstract upsert(
      portalName: string,
      key: string,
      payload: ServiceCategoryPayload
   ): Promise<void>;

   /** False when no such category existed. */
   abstract delete(portalName: string, key: string): Promise<boolean>;

   abstract setActive(
      portalName: string,
      key: string,
      isActive: boolean
   ): Promise<void>;
}
