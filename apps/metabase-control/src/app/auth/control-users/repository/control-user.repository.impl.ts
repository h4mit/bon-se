import type { ControlUserSource } from '../types/control-user.repository.impl.types';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { ControlUserEntity } from '../../schema/index';
import { ControlUserRepository } from './control-user.repository';
import type {
   ControlUserChange,
   ControlUserCredentials,
   ControlUserRecord,
   NewControlUser
} from '../types/control-user.repository.types';

@Injectable()
export class ControlUserRepositoryImpl implements ControlUserRepository {
   constructor(
      @InjectModel(ControlUserEntity.name)
      private readonly model: Model<ControlUserEntity>
   ) {}

   async findCredentialsByPhone(
      phone: string
   ): Promise<ControlUserCredentials | null> {
      const user = await this.model
         .findOne({ phone })
         .select('+passwordHash')
         .lean();
      return user ? this.credentials(user) : null;
   }

   async findByPhone(phone: string): Promise<ControlUserRecord | null> {
      const user = await this.model.findOne({ phone }).lean();
      return user ? this.record(user) : null;
   }

   async list(): Promise<ControlUserRecord[]> {
      const users = await this.model.find().sort({ createdAt: 1 }).lean();
      return users.map(user => this.record(user));
   }

   async setupAvailable(): Promise<boolean> {
      return (await this.model.exists({})) === null;
   }

   async createInitialSuperAdmin(input: {
      phone: string;
      passwordHash: string;
   }): Promise<ControlUserRecord | null> {
      if (!(await this.setupAvailable())) return null;
      const user = await this.model.create({
         phone: input.phone,
         passwordHash: input.passwordHash,
         role: 'super-admin',
         active: true,
         mustChangePassword: true,
         createdByPhone: 'initial-setup',
         updatedByPhone: 'initial-setup'
      });
      return this.record(user.toObject());
   }

   async create(input: NewControlUser): Promise<ControlUserRecord> {
      const user = await this.model.create({
         phone: input.phone,
         passwordHash: input.passwordHash,
         role: input.role,
         active: true,
         mustChangePassword: true,
         createdByPhone: input.actorPhone,
         updatedByPhone: input.actorPhone
      });
      return this.record(user.toObject());
   }

   async update(
      id: string,
      update: ControlUserChange
   ): Promise<ControlUserRecord | null> {
      const user = await this.model
         .findOneAndUpdate(
            { _id: new Types.ObjectId(id), role: { $ne: 'super-admin' } },
            {
               $set: {
                  ...(update.role ? { role: update.role } : {}),
                  ...(update.active === undefined
                     ? {}
                     : { active: update.active }),
                  updatedByPhone: update.actorPhone
               }
            },
            { returnDocument: 'after' }
         )
         .lean();
      return user ? this.record(user) : null;
   }

   async setPassword(
      phone: string,
      passwordHash: string,
      mustChangePassword: boolean,
      actorPhone: string
   ): Promise<ControlUserRecord | null> {
      const user = await this.model
         .findOneAndUpdate(
            { phone, active: true },
            {
               $set: {
                  passwordHash,
                  mustChangePassword,
                  updatedByPhone: actorPhone
               }
            },
            { returnDocument: 'after' }
         )
         .lean();
      return user ? this.record(user) : null;
   }

   async setPasswordById(
      id: string,
      passwordHash: string,
      actorPhone: string
   ): Promise<ControlUserRecord | null> {
      const user = await this.model
         .findOneAndUpdate(
            {
               _id: new Types.ObjectId(id),
               role: { $ne: 'super-admin' }
            },
            {
               $set: {
                  passwordHash,
                  mustChangePassword: true,
                  updatedByPhone: actorPhone
               }
            },
            { returnDocument: 'after' }
         )
         .lean();
      return user ? this.record(user) : null;
   }

   async markLogin(phone: string): Promise<void> {
      await this.model.updateOne(
         { phone, active: true },
         { $set: { lastLoginAt: new Date() } }
      );
   }

   private credentials(value: ControlUserSource): ControlUserCredentials {
      return {
         ...this.record(value),
         passwordHash: value.passwordHash
      };
   }

   private record(value: ControlUserSource): ControlUserRecord {
      const createdAt = value.createdAt;
      const updatedAt = value.updatedAt;
      return {
         id: String(value._id),
         phone: value.phone,
         role: value.role,
         active: value.active === true,
         mustChangePassword: value.mustChangePassword === true,
         ...(value.lastLoginAt instanceof Date
            ? { lastLoginAt: value.lastLoginAt.toISOString() }
            : {}),
         ...(createdAt instanceof Date
            ? { createdAt: createdAt.toISOString() }
            : {}),
         ...(updatedAt instanceof Date
            ? { updatedAt: updatedAt.toISOString() }
            : {})
      };
   }
}
