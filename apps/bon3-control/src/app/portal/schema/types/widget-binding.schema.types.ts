import { type HydratedDocument } from 'mongoose';
import type { WidgetBindingEntity } from '../widget-binding.schema';

export type WidgetBindingDocument = HydratedDocument<WidgetBindingEntity>;
