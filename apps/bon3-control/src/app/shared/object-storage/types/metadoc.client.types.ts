export type MetadocOperation = 'upload' | 'read';

export type MetadocObjectKind = 'image' | 'file';

export interface MetadocUploadResult {
   refId: string;
   responseRequestId: string;
   createdAt: Date;
   updatedAt?: Date;
}

export interface MetadocDownloadResult {
   body: Buffer;
   contentType?: string;
   etag?: string;
}

export interface UploadEnvelope {
   requestId: string;
   success: true;
   data: {
      refId: string;
      createdAt: string;
      updatedAt?: string;
   };
}
