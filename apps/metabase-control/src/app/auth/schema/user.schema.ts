import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { type KycLevel } from '@metabase-workspace/control/contracts';

@Schema({ timestamps: true })
export class UserEntity {
   @Prop({ required: true, unique: true, index: true, sparse: true })
   identitySubject!: string;

   @Prop({ required: true, index: true })
   phone!: string;

   @Prop({ index: true })
   email?: string;

   @Prop()
   displayName?: string;

   @Prop({ type: [String], default: [] })
   groups!: string[];

   @Prop({ type: [String], default: [] })
   roles!: string[];

   @Prop({ type: [String], default: [] })
   permissions!: string[];

   @Prop()
   kycLevel?: KycLevel;

   @Prop({ default: true })
   active!: boolean;

   @Prop()
   lastLoginAt?: string;
}

export const UserSchema = SchemaFactory.createForClass(UserEntity);
