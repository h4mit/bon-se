import { type HydratedDocument } from 'mongoose';
import type { PortalEntity } from '../portal.schema';

export type PortalDocument = HydratedDocument<PortalEntity>;
