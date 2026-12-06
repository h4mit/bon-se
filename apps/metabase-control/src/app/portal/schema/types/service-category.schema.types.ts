import { type HydratedDocument } from 'mongoose';
import type { ServiceCategoryEntity } from '../service-category.schema';

export type ServiceCategoryDocument = HydratedDocument<ServiceCategoryEntity>;
