import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class ServiceContractEntity {
   @Prop({ required: true, unique: true, index: true }) serviceKey!: string;
   @Prop({ required: true, index: true }) microserviceKey!: string;
   @Prop({ type: [String], default: [] }) methods!: string[];
   @Prop({ required: true, default: '' }) labelFa!: string;
   @Prop({ required: true, default: '' }) labelEn!: string;
   @Prop({ required: true, default: '' }) descriptionFa!: string;
   @Prop({ required: true, default: '' }) descriptionEn!: string;
   @Prop({ type: [String], default: [] }) ownerWidgetIds!: string[];
   @Prop({ required: true, default: 'active' }) status!:
      'active' | 'paused' | 'archived';
   @Prop({ default: false }) refreshesSession?: boolean;
}

export const ServiceContractSchema = SchemaFactory.createForClass(
   ServiceContractEntity
);
ServiceContractSchema.index({ microserviceKey: 1, status: 1 });
