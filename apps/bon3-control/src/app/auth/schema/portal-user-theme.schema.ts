import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { UserEntity } from './user.schema';

@Schema({ timestamps: true, collection: 'portal_user_themes' })
export class PortalUserThemeEntity {
   @Prop({
      type: MongooseSchema.Types.ObjectId,
      ref: UserEntity.name,
      required: true
   })
   userId!: Types.ObjectId;

   @Prop({ required: true })
   portalName!: string;

   @Prop({ required: true })
   themeName!: string;
}

export const PortalUserThemeSchema = SchemaFactory.createForClass(
   PortalUserThemeEntity
);

PortalUserThemeSchema.index(
   { userId: 1, portalName: 1 },
   { unique: true, name: 'portal_user_theme_owner_unique' }
);
