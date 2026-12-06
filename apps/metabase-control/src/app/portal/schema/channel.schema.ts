import { OmniChannel } from '@metabase-workspace/control/contracts';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class ChannelEntity {
   @Prop({ type: String, required: true, unique: true, index: true })
   channel!: OmniChannel;
   @Prop({ required: true, default: true }) enabled!: boolean;
   @Prop({ type: [String], default: [] }) allowedOrigins!: string[];
}

export const ChannelSchema = SchemaFactory.createForClass(ChannelEntity);
