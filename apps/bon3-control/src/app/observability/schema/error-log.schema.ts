import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class ErrorLogEntity {
   @Prop({ required: true, index: true }) code!: string;
   @Prop({ required: true }) message!: string;
   @Prop({ required: true }) at!: string;
}

export const ErrorLogSchema = SchemaFactory.createForClass(ErrorLogEntity);
