import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class IntentEntity {
   @Prop({ required: true, index: true }) action!: string;
   @Prop({ required: true, index: true }) source!: string;
   @Prop({ type: Object, required: true }) payload!: Record<string, unknown>;
}

export const IntentSchema = SchemaFactory.createForClass(IntentEntity);
