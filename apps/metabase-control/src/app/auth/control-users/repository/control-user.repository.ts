import type {
   ControlUserRecord,
   ControlUserCredentials,
   NewControlUser,
   ControlUserChange
} from '../types/control-user.repository.types';

/**
 * Control Portal operators. The super admin is created once, by initial
 * setup, and cannot be changed through `update` or `setPasswordById`.
 */
export abstract class ControlUserRepository {
   abstract findCredentialsByPhone(
      phone: string
   ): Promise<ControlUserCredentials | null>;

   abstract findByPhone(phone: string): Promise<ControlUserRecord | null>;

   abstract list(): Promise<ControlUserRecord[]>;

   /** True only while no control user exists at all. */
   abstract setupAvailable(): Promise<boolean>;

   /** `null` when setup has already been done. */
   abstract createInitialSuperAdmin(input: {
      phone: string;
      passwordHash: string;
   }): Promise<ControlUserRecord | null>;

   abstract create(input: NewControlUser): Promise<ControlUserRecord>;

   abstract update(
      id: string,
      change: ControlUserChange
   ): Promise<ControlUserRecord | null>;

   /** Sets an active user's own password. */
   abstract setPassword(
      phone: string,
      passwordHash: string,
      mustChangePassword: boolean,
      actorPhone: string
   ): Promise<ControlUserRecord | null>;

   /** Admin reset; the user must change it on next login. */
   abstract setPasswordById(
      id: string,
      passwordHash: string,
      actorPhone: string
   ): Promise<ControlUserRecord | null>;

   abstract markLogin(phone: string): Promise<void>;
}
