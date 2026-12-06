import type { ServiceCategoryEntity } from '../../schema/index';

export type ServiceCategoryPayload = Omit<ServiceCategoryEntity, 'portalName'>;
