import type { ControlUserRole } from './types/control-user.schema.types';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

export const CONTROL_USER_ROLES = [
   'super-admin',
   'admin',
   'editor',
   'viewer'
] as const;

@Schema({ collection: 'control_users', timestamps: true })
export class ControlUserEntity {
   @Prop({ required: true, unique: true, index: true })
   phone!: string;

   @Prop({ required: true, select: false })
   passwordHash!: string;

   @Prop({ required: true, enum: CONTROL_USER_ROLES, index: true })
   role!: ControlUserRole;

   @Prop({ required: true, default: true, index: true })
   active!: boolean;

   @Prop({ required: true, default: false })
   mustChangePassword!: boolean;

   @Prop()
   lastLoginAt?: Date;

   @Prop()
   createdByPhone?: string;

   @Prop()
   updatedByPhone?: string;

   createdAt?: Date;
   updatedAt?: Date;
}

export const ControlUserSchema =
   SchemaFactory.createForClass(ControlUserEntity);
ControlUserSchema.index(
   { role: 1 },
   {
      name: 'control_users_single_super_admin',
      unique: true,
      partialFilterExpression: { role: 'super-admin' }
   }
);
