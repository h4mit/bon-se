import type { ControlAuthentication } from '../types/control-user.service.types';
import {
   ConflictException,
   Injectable,
   NotFoundException,
   UnauthorizedException
} from '@nestjs/common';
import { Types } from 'mongoose';
import { AuthClaims } from '@metabase-workspace/control/contracts';
import { accessTokenExpiry } from '../../access/service/access-token.service';
import { normalizeClaims } from '../../access/policy/auth-roles';
import { ControlUserRepository } from '../repository/control-user.repository';
import type { ControlUserRecord } from '../types/control-user.repository.types';
import { AssignableControlUserRole } from '../../schema/index';
import { ControlPasswordService } from './control-password.service';

@Injectable()
export class ControlUserService {
   constructor(
      private readonly users: ControlUserRepository,
      private readonly passwords: ControlPasswordService
   ) {}

   async authenticate(
      phone: string,
      password: string
   ): Promise<ControlAuthentication> {
      const user = await this.users.findCredentialsByPhone(phone);
      const passwordMatches = await this.passwords.verify(
         password,
         user?.passwordHash
      );
      if (!user || !user.active || !passwordMatches) {
         throw new UnauthorizedException('control_login_failed');
      }
      await this.users.markLogin(user.phone);
      return {
         claims: this.claims(user),
         mustChangePassword: user.mustChangePassword
      };
   }

   setupAvailable(): Promise<boolean> {
      return this.users.setupAvailable();
   }

   async setupInitialSuperAdmin(
      phone: string,
      password: string
   ): Promise<ControlAuthentication> {
      if (!(await this.users.setupAvailable())) {
         throw new ConflictException('control_setup_completed');
      }
      const passwordHash = await this.passwords.hash(password);
      try {
         const user = await this.users.createInitialSuperAdmin({
            phone,
            passwordHash
         });
         if (!user) throw new ConflictException('control_setup_completed');
         return {
            claims: this.claims(user),
            mustChangePassword: true
         };
      } catch (error) {
         if (this.isDuplicate(error)) {
            throw new ConflictException('control_setup_completed');
         }
         throw error;
      }
   }

   async authoritativeClaims(phone: string): Promise<AuthClaims | null> {
      const user = await this.users.findByPhone(phone);
      return user?.active ? this.claims(user) : null;
   }

   list(): Promise<ControlUserRecord[]> {
      return this.users.list();
   }

   async create(
      input: {
         phone: string;
         password: string;
         role: AssignableControlUserRole;
      },
      actorPhone: string
   ): Promise<ControlUserRecord> {
      if (await this.users.findByPhone(input.phone)) {
         throw new ConflictException('control_user_exists');
      }
      const passwordHash = await this.passwords.hash(input.password);
      try {
         return await this.users.create({
            phone: input.phone,
            passwordHash,
            role: input.role,
            actorPhone
         });
      } catch (error) {
         if (this.isDuplicate(error)) {
            throw new ConflictException('control_user_exists');
         }
         throw error;
      }
   }

   async update(
      id: string,
      update: { role?: AssignableControlUserRole; active?: boolean },
      actorPhone: string
   ): Promise<ControlUserRecord> {
      this.assertObjectId(id);
      const user = await this.users.update(id, { ...update, actorPhone });
      if (!user) throw new NotFoundException('control_user_not_found');
      return user;
   }

   async resetPassword(
      id: string,
      password: string,
      actorPhone: string
   ): Promise<ControlUserRecord> {
      this.assertObjectId(id);
      const passwordHash = await this.passwords.hash(password);
      const user = await this.users.setPasswordById(
         id,
         passwordHash,
         actorPhone
      );
      if (!user) throw new NotFoundException('control_user_not_found');
      return user;
   }

   async changeOwnPassword(
      phone: string,
      currentPassword: string,
      newPassword: string
   ): Promise<ControlUserRecord> {
      const user = await this.users.findCredentialsByPhone(phone);
      if (
         !user?.active ||
         !(await this.passwords.verify(currentPassword, user.passwordHash))
      ) {
         throw new UnauthorizedException('control_password_invalid');
      }
      if (await this.passwords.verify(newPassword, user.passwordHash)) {
         throw new ConflictException('control_password_reused');
      }
      const passwordHash = await this.passwords.hash(newPassword);
      const updated = await this.users.setPassword(
         phone,
         passwordHash,
         false,
         phone
      );
      if (!updated) throw new NotFoundException('control_user_not_found');
      return updated;
   }

   private claims(user: ControlUserRecord): AuthClaims {
      return normalizeClaims({
         authSource: 'control',
         subject: user.id,
         phone: user.phone,
         roles: [user.role],
         permissions: [],
         mustChangePassword: user.mustChangePassword,
         exp: accessTokenExpiry()
      });
   }

   private assertObjectId(id: string): void {
      if (!Types.ObjectId.isValid(id)) {
         throw new NotFoundException('control_user_not_found');
      }
   }

   private isDuplicate(error: unknown): boolean {
      return (
         typeof error === 'object' &&
         error !== null &&
         'code' in error &&
         error.code === 11000
      );
   }
}
