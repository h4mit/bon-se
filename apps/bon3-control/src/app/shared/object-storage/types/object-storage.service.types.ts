import type { ObjectAssetKind } from './object-asset.schema.types';

export interface StoredUploadFile {
   originalname: string;
   mimetype: string;
   buffer: Buffer;
}

export interface UploadResult {
   key: string;
   url: string;
}

export interface ReadResult {
   body: Buffer;
   contentType: string;
   fileName: string;
   purpose: string;
   etag?: string;
}

export interface PreparedUpload {
   assetId: string;
   requestId: string;
   kind: ObjectAssetKind;
   purpose: string;
   fileName: string;
   contentType: string;
   sizeBytes: number;
   sha256: string;
   buffer: Buffer;
}
