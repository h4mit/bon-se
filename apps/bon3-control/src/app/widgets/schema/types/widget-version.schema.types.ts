import { type HydratedDocument } from 'mongoose';
import type { WidgetVersionEntity } from '../widget-version.schema';

export type WidgetVersionDocument = HydratedDocument<WidgetVersionEntity>;
