import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes } from 'mongoose';
import type { ReferenceResourceState } from '../types/reference-consistency.types';

@Schema({ collection: 'reference_coordination', timestamps: true })
export class ReferenceCoordinationEntity {
   @Prop({ required: true }) key!: string;
   @Prop({ required: true, enum: ['active', 'deleting', 'deleted'] })
   state!: ReferenceResourceState;
   @Prop({ required: true, default: 0 }) revision!: number;
   @Prop() operationId?: string;
   @Prop({ type: SchemaTypes.Mixed }) payload?: unknown;
}

export const ReferenceCoordinationSchema = SchemaFactory.createForClass(
   ReferenceCoordinationEntity
);
ReferenceCoordinationSchema.index({ key: 1 }, { unique: true });
