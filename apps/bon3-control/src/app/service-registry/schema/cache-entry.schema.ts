import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class CacheEntryEntity {
   @Prop({ required: true, unique: true, index: true }) key!: string;
   @Prop({ type: Object, required: true, default: {} }) value!: Record<
      string,
      unknown
   >;
   @Prop({ required: true }) at!: string;
}

export const CacheEntrySchema = SchemaFactory.createForClass(CacheEntryEntity);
