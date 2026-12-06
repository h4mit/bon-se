import { type HydratedDocument } from 'mongoose';
import type { IntentEntity } from '../intent.schema';

export type IntentDocument = HydratedDocument<IntentEntity>;
