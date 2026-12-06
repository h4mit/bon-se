import type {
   ObjectAssetRecord,
   PendingObjectAsset,
   StoredObjectReference
} from '../types/object-asset.repository.types';

/**
 * Local metadata for files kept in object storage. An asset moves from `uploading`
 * to `active` (or `failed`), and to `unreferenced` once nothing uses it;
 * only active or unreferenced assets with a completed upload are readable.
 */
export abstract class ObjectAssetRepository {
   abstract createUploading(asset: PendingObjectAsset): Promise<void>;

   abstract markActive(
      assetId: string,
      reference: StoredObjectReference
   ): Promise<ObjectAssetRecord | null>;

   abstract markFailed(assetId: string, failureCode: string): Promise<void>;

   abstract findReadable(assetId: string): Promise<ObjectAssetRecord | null>;

   abstract markUnreferenced(assetId: string): Promise<void>;
}
