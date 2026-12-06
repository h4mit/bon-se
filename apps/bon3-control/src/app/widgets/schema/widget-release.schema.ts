import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class WidgetReleaseEntity {
   @Prop({ required: true, index: true }) widgetId!: string;
   @Prop({ required: true, index: true }) version!: string;
   @Prop({ required: true, default: 'content', index: true }) kind!:
      'content' | 'authentication';
   @Prop({ required: true, default: '' }) displayName!: string;
   @Prop({ required: true, default: '' }) logoUrl!: string;
   @Prop({ required: true, default: '' }) elementTag!: string;
   @Prop({ required: true }) buildUrl!: string;
   @Prop({ required: true, default: '' }) integrity!: string;
   @Prop({ required: true, default: '' }) artifactKey!: string;
   @Prop({ default: '' }) buildUrlFa!: string;
   @Prop({ default: '' }) integrityFa!: string;
   @Prop({ default: '' }) artifactKeyFa!: string;
   @Prop({ default: '' }) metadataUrl!: string;
   @Prop({ default: '' }) metadataIntegrity!: string;
   @Prop({ default: '' }) metadataArtifactKey!: string;
   @Prop({ required: true, default: 'stable' }) channel!:
      'stable' | 'blue' | 'green' | 'canary';
   @Prop({ required: true, default: 'active' }) status!:
      'active' | 'paused' | 'archived';
   @Prop({ required: true, default: 0 }) rolloutPercent!: number;
   @Prop({ type: [String], default: [] }) serviceKeys!: string[];
   @Prop({ type: Object, default: {} }) config!: Record<string, unknown>;
   @Prop({ type: Object, default: {} }) serviceRoutes!: Record<string, string>;
}

export const WidgetReleaseSchema =
   SchemaFactory.createForClass(WidgetReleaseEntity);
WidgetReleaseSchema.index({ widgetId: 1, version: 1 }, { unique: true });
WidgetReleaseSchema.index({ widgetId: 1, channel: 1, createdAt: -1 });
