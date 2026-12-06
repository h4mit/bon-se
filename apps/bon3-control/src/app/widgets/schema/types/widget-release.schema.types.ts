import { type HydratedDocument } from 'mongoose';
import type { WidgetReleaseEntity } from '../widget-release.schema';

export type WidgetReleaseDocument = HydratedDocument<WidgetReleaseEntity>;
