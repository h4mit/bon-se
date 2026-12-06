import { type HydratedDocument } from 'mongoose';
import type { AnalyticsEntity } from '../analytics.schema';

export type AnalyticsDocument = HydratedDocument<AnalyticsEntity>;
