import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { AuthClaims } from '@bon3/control-contracts';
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

   @Prop({ required: true })
   issuer!: string;

   @Prop({ required: true })
   clientId!: string;

   // Separate snapshots keep one portal's permissions out of a different portal session.
   @Prop({
      type: {
         phone: String,
         roles: [String],
         permissions: [String],
         kycLevel: String
      },
      required: true
   })
   portalClaims!: Pick<
      AuthClaims,
      'phone' | 'roles' | 'permissions' | 'kycLevel'
   >;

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
