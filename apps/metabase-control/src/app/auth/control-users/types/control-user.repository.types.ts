import type {
   AssignableControlUserRole,
   ControlUserRole
} from '../../schema/index';

export interface ControlUserRecord {
   id: string;
   phone: string;
   role: ControlUserRole;
   active: boolean;
   mustChangePassword: boolean;
   lastLoginAt?: string;
   createdAt?: string;
   updatedAt?: string;
}

export interface ControlUserCredentials extends ControlUserRecord {
   passwordHash: string;
}

export interface NewControlUser {
   phone: string;
   passwordHash: string;
   role: AssignableControlUserRole;
   actorPhone: string;
}

export interface ControlUserChange {
   role?: AssignableControlUserRole;
   active?: boolean;
   actorPhone: string;
}
