import type { ObjectAssetSource } from '../types/object-asset.repository.impl.types';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { ObjectAssetRepository } from './object-asset.repository';
import type {
   ObjectAssetRecord,
   PendingObjectAsset,
   StoredObjectReference
} from '../types/object-asset.repository.types';
import { ObjectAssetEntity } from '../schema/object-asset.schema';

@Injectable()
export class ObjectAssetRepositoryImpl implements ObjectAssetRepository {
   constructor(
      @InjectModel(ObjectAssetEntity.name)
      private readonly model: Model<ObjectAssetEntity>
   ) {}

   async createUploading(input: PendingObjectAsset): Promise<void> {
      await this.model.create({ ...input, status: 'uploading' });
   }

   async markActive(
      assetId: string,
      input: StoredObjectReference
   ): Promise<ObjectAssetRecord | null> {
      const value = await this.model
         .findOneAndUpdate(
            { assetId, status: 'uploading' },
            {
               $set: {
                  ...input,
                  status: 'active'
               },
               $unset: { failureCode: 1 }
            },
            { returnDocument: 'after' }
         )
         .lean();
      return value ? this.record(value) : null;
   }

   async markFailed(assetId: string, failureCode: string): Promise<void> {
      await this.model.updateOne(
         { assetId, status: 'uploading' },
         { $set: { status: 'failed', failureCode } }
      );
   }

   async findReadable(assetId: string): Promise<ObjectAssetRecord | null> {
      const value = await this.model
         .findOne({
            assetId,
            status: { $in: ['active', 'unreferenced'] },
            refId: { $type: 'string' }
         })
         .lean();
      return value ? this.record(value) : null;
   }

   async markUnreferenced(assetId: string): Promise<void> {
      await this.model.updateOne(
         { assetId, status: { $in: ['active', 'unreferenced'] } },
         { $set: { status: 'unreferenced' } }
      );
   }

   private record(value: ObjectAssetSource): ObjectAssetRecord {
      return {
         assetId: value.assetId,
         ...(value.refId ? { refId: value.refId } : {}),
         kind: value.kind,
         purpose: value.purpose,
         originalName: value.originalName,
         contentType: value.contentType,
         sizeBytes: value.sizeBytes,
         sha256: value.sha256,
         status: value.status,
         upstreamRequestId: value.upstreamRequestId,
         ...(value.upstreamResponseRequestId
            ? { upstreamResponseRequestId: value.upstreamResponseRequestId }
            : {}),
         ...(value.upstreamCreatedAt instanceof Date
            ? { upstreamCreatedAt: value.upstreamCreatedAt.toISOString() }
            : {}),
         ...(value.upstreamUpdatedAt instanceof Date
            ? { upstreamUpdatedAt: value.upstreamUpdatedAt.toISOString() }
            : {})
      };
   }
}
