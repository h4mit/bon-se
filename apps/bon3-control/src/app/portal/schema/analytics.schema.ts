import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class AnalyticsEntity {
   @Prop({ required: true, index: true }) portal!: string;
   @Prop({ required: true, index: true }) page!: string;
   @Prop({ required: true, index: true }) action!: string;
   @Prop({ required: true }) at!: string;
}

export const AnalyticsSchema = SchemaFactory.createForClass(AnalyticsEntity);
