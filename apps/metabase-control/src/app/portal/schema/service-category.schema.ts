import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class ServiceItemEntity {
   @Prop({ required: true, index: true }) key!: string;
   @Prop({ required: true }) route!: string;
   @Prop({ required: true, default: '' }) serviceKey!: string;
   @Prop({ required: true }) widgetId!: string;
   @Prop({ required: true }) icon!: string;
   @Prop({ required: true }) labelFa!: string;
   @Prop({ required: true }) labelEn!: string;
   @Prop({ required: true, default: 'stable' }) rolloutMode!:
      'stable' | 'blue-green' | 'canary';
   @Prop({ required: true, default: '' }) widgetVersion!: string;
   @Prop({ required: true, default: '' }) widgetBuildUrl!: string;
   @Prop({ required: true, default: '' }) widgetElementTag!: string;
   @Prop({ type: [String], default: [] }) methods!: string[];
   @Prop({ type: [String], default: [] }) queryParams!: string[];
   @Prop({ type: [String], default: [] }) visibleRoles!: string[];
   @Prop({ type: [String], default: [] }) visibleUsers!: string[];
   @Prop({ type: [String], default: [] }) requiredPermissions!: string[];
   @Prop({ type: [String], default: [] }) channels!: string[];
   @Prop({ required: true, default: true }) isActive!: boolean;
   @Prop({ required: true, default: false }) isDisabled!: boolean;
   @Prop({ required: true, default: false }) isComingSoon!: boolean;
   @Prop({ required: true, default: 100 }) order!: number;
}

export const ServiceItemSchema =
   SchemaFactory.createForClass(ServiceItemEntity);

@Schema({ timestamps: true })
export class ServiceCategoryEntity {
   @Prop({ required: true, index: true }) portalName!: string;
   @Prop({ required: true, index: true }) key!: string;
   @Prop({ required: true }) labelFa!: string;
   @Prop({ required: true }) labelEn!: string;
   @Prop({ required: true }) icon!: string;
   @Prop({ required: true, default: 100 }) order!: number;
   @Prop({ required: true, default: true }) isActive!: boolean;
   @Prop({ type: [ServiceItemSchema], default: [] })
   services!: ServiceItemEntity[];
}

export const ServiceCategorySchema = SchemaFactory.createForClass(
   ServiceCategoryEntity
);
ServiceCategorySchema.index({ portalName: 1, key: 1 }, { unique: true });
ServiceCategorySchema.index({ portalName: 1, order: 1 });
