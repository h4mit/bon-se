import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class WidgetVersionEntity {
   @Prop({ required: true, unique: true, index: true }) widgetId!: string;
   @Prop({ required: true }) version!: string;
}

export const WidgetVersionSchema =
   SchemaFactory.createForClass(WidgetVersionEntity);
