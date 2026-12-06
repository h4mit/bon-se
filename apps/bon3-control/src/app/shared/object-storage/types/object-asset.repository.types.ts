import type {
   ObjectAssetKind,
   ObjectAssetStatus
} from './object-asset.schema.types';

export interface ObjectAssetRecord {
   assetId: string;
   refId?: string;
   kind: ObjectAssetKind;
   purpose: string;
   originalName: string;
   contentType: string;
   sizeBytes: number;
   sha256: string;
   status: ObjectAssetStatus;
   upstreamRequestId: string;
   upstreamResponseRequestId?: string;
   upstreamCreatedAt?: string;
   upstreamUpdatedAt?: string;
}

export interface PendingObjectAsset {
   assetId: string;
   kind: ObjectAssetKind;
   purpose: string;
   originalName: string;
   contentType: string;
   sizeBytes: number;
   sha256: string;
   upstreamRequestId: string;
}

export interface StoredObjectReference {
   refId: string;
   upstreamResponseRequestId?: string;
   upstreamCreatedAt: Date;
   upstreamUpdatedAt?: Date;
}
