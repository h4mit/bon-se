import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class MicroserviceEntity {
   @Prop({ required: true, unique: true, index: true }) key!: string;
   @Prop({ required: true }) url!: string;
   @Prop({ min: 1, max: 65535 }) port?: number;
}

export const MicroserviceSchema =
   SchemaFactory.createForClass(MicroserviceEntity);
