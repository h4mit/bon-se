import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'administrative_audits', timestamps: true })
export class AdministrativeAuditEntity {
   @Prop({ required: true, maxlength: 128 }) action!: string;
   @Prop({ required: true, enum: ['control-user'] }) actorType!: string;
   @Prop({ required: true, maxlength: 64 }) actorId!: string;
   @Prop({ required: true, maxlength: 64 }) targetType!: string;
   @Prop({ required: true, maxlength: 256 }) targetId!: string;
   @Prop({ maxlength: 128 }) portalName?: string;
   declare createdAt: Date;
   @Prop({ type: Number }) expectedRevision?: number;
   @Prop({ type: Number }) resultingRevision?: number;
   @Prop({ maxlength: 128 }) requestId?: string;
}

export const AdministrativeAuditSchema = SchemaFactory.createForClass(
   AdministrativeAuditEntity
);
AdministrativeAuditSchema.index({ actorId: 1, createdAt: -1 });
AdministrativeAuditSchema.index({ action: 1, createdAt: -1 });
AdministrativeAuditSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
AdministrativeAuditSchema.index({ portalName: 1, createdAt: -1 });
