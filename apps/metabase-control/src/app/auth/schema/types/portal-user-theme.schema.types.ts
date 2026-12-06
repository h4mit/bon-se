import { type HydratedDocument } from 'mongoose';
import type { PortalUserThemeEntity } from '../portal-user-theme.schema';

export type PortalUserThemeDocument = HydratedDocument<PortalUserThemeEntity>;
