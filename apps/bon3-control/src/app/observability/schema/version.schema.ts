import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class VersionEntity {
   @Prop({ required: true, unique: true, index: true }) name!: string;
   @Prop({ required: true }) version!: string;
}

export const VersionSchema = SchemaFactory.createForClass(VersionEntity);
