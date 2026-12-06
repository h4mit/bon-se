import { type HydratedDocument } from 'mongoose';
import type { CONTROL_USER_ROLES } from '../control-user.schema';
import type { ControlUserEntity } from '../control-user.schema';

export type ControlUserRole = (typeof CONTROL_USER_ROLES)[number];

export type AssignableControlUserRole = Exclude<ControlUserRole, 'super-admin'>;

export type ControlUserDocument = HydratedDocument<ControlUserEntity>;
