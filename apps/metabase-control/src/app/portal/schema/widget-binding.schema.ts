import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class WidgetBindingEntity {
   @Prop({ required: true, index: true }) portalName!: string;
   @Prop({ required: true, index: true }) widgetId!: string;
   @Prop({ required: true }) serviceId!: string;
   @Prop({ type: [String], default: [] }) methods!: string[];
   @Prop({ type: [String], default: [] }) queryParams!: string[];
   @Prop({ type: [String], default: [] }) intentActions!: string[];
}

export const WidgetBindingSchema =
   SchemaFactory.createForClass(WidgetBindingEntity);
WidgetBindingSchema.index({ portalName: 1, widgetId: 1 }, { unique: true });
