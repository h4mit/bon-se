import { type HydratedDocument } from 'mongoose';
import type { RouteMetaEntity } from '../route-meta.schema';

export type RouteMetaDocument = HydratedDocument<RouteMetaEntity>;
