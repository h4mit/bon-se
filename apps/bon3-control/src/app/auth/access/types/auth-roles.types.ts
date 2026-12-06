import type { CONTROL_PERMISSIONS } from '../policy/auth-roles';

export type ControlPermission = (typeof CONTROL_PERMISSIONS)[number];
