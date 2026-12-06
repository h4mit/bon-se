import { SupportedLocale } from '@metabase-workspace/control/contracts';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class RouteMetaEntity {
   @Prop({ required: true, index: true }) portalName!: string;
   @Prop({ type: String, required: true, enum: ['fa', 'en'] })
   lang!: SupportedLocale;
   @Prop({ required: true }) pageName!: string;
   @Prop({ required: true }) path!: string;
   @Prop({ type: Object, default: {} }) metaJson!: Record<string, unknown>;
}

export const RouteMetaSchema = SchemaFactory.createForClass(RouteMetaEntity);
RouteMetaSchema.index(
   { portalName: 1, lang: 1, pageName: 1 },
   { unique: true }
);
