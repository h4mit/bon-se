import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { UserEntity } from './user.schema';

@Schema({ timestamps: true })
export class AuthSessionEntity {
   @Prop({
      type: Types.ObjectId,
      ref: UserEntity.name,
      required: true,
      index: true
   })
   userId!: Types.ObjectId;

   @Prop({ required: true, unique: true, index: true })
   sessionId!: string;

   @Prop({ index: true })
   portalName?: string;

   @Prop({ required: true })
   appAccessToken!: string;

   @Prop({ required: true })
   metapodAccessToken!: string;

   @Prop({ required: true })
   metapodRefreshToken!: string;

   @Prop()
   metapodIdToken?: string;

   @Prop({ required: true })
   metapodAccessExpiresAt!: string;

   @Prop({ required: true })
   metapodRefreshExpiresAt!: string;

   @Prop({ type: Date, required: true })
   purgeAt!: Date;

   @Prop({ default: true, index: true })
   active!: boolean;

   @Prop({ default: false, index: true })
   authorizationHydrated!: boolean;

   @Prop()
   userAgent?: string;

   @Prop()
   ipAddress?: string;

   @Prop()
   revokedAt?: string;
}

export const AuthSessionSchema =
   SchemaFactory.createForClass(AuthSessionEntity);
AuthSessionSchema.index({ userId: 1, active: 1 });
AuthSessionSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });
