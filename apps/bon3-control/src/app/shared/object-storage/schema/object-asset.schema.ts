import type {
   ObjectAssetKind,
   ObjectAssetStatus
} from '../types/object-asset.schema.types';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

export const OBJECT_ASSET_KINDS = ['image', 'file'] as const;

export const OBJECT_ASSET_STATUSES = [
   'uploading',
   'active',
   'failed',
   'unreferenced'
] as const;

@Schema({ collection: 'object_assets', timestamps: true })
export class ObjectAssetEntity {
   @Prop({ required: true })
   assetId!: string;

   @Prop()
   refId?: string;

   @Prop({ required: true, enum: OBJECT_ASSET_KINDS })
   kind!: ObjectAssetKind;

   @Prop({ required: true })
   purpose!: string;

   @Prop({ required: true })
   originalName!: string;

   @Prop({ required: true })
   contentType!: string;

   @Prop({ required: true, min: 1 })
   sizeBytes!: number;

   @Prop({ required: true })
   sha256!: string;

   @Prop({ required: true, enum: OBJECT_ASSET_STATUSES })
   status!: ObjectAssetStatus;

   @Prop({ required: true })
   upstreamRequestId!: string;

   @Prop()
   upstreamResponseRequestId?: string;

   @Prop()
   upstreamCreatedAt?: Date;

   @Prop()
   upstreamUpdatedAt?: Date;

   @Prop()
   failureCode?: string;

   createdAt?: Date;
   updatedAt?: Date;
}

export const ObjectAssetSchema =
   SchemaFactory.createForClass(ObjectAssetEntity);

ObjectAssetSchema.index(
   { assetId: 1 },
   { name: 'object_assets_asset_id_unique', unique: true }
);
ObjectAssetSchema.index(
   { refId: 1 },
   {
      name: 'object_assets_ref_id_unique',
      unique: true,
      partialFilterExpression: { refId: { $type: 'string' } }
   }
);
ObjectAssetSchema.index(
   { upstreamRequestId: 1 },
   { name: 'object_assets_upstream_request_id_unique', unique: true }
);
ObjectAssetSchema.index(
   { status: 1, purpose: 1, createdAt: -1 },
   { name: 'object_assets_status_purpose_created_at' }
);
