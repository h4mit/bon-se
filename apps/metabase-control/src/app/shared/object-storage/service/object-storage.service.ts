import type {
   StoredUploadFile,
   UploadResult,
   ReadResult,
   PreparedUpload
} from '../types/object-storage.service.types';
import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ApplicationError } from '../../errors/application-error';
import { MetadocClient } from '../client/metadoc.client';
import { ObjectAssetRepository } from '../repository/object-asset.repository';
import type { ObjectAssetRecord } from '../types/object-asset.repository.types';

import { isRecord } from '@metabase-workspace/control/validators';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';
import { isValidImageAsset } from '../helper/image-asset.validation';

const IMAGE_TYPES = new Set([
   'image/jpeg',
   'image/png',
   'image/webp',
   'image/svg+xml',
   'image/x-icon',
   'image/vnd.microsoft.icon'
]);
const ASSET_ID_PATTERN =
   /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CONTENT_TYPE_PATTERN =
   /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/;

@Injectable()
export class ObjectStorageService {
   private readonly maxUploadBytes = positiveInteger(
      requiredEnvironmentVariable('METADOC_MAX_UPLOAD_BYTES')
   );

   constructor(
      private readonly assets: ObjectAssetRepository,
      private readonly metadoc: MetadocClient
   ) {}

   uploadLogo(
      portalName: string,
      file: StoredUploadFile
   ): Promise<UploadResult> {
      return this.uploadImage(
         `portal-logos/${portalName}`,
         file,
         'invalid_logo_file'
      );
   }

   uploadFavicon(
      portalName: string,
      file: StoredUploadFile
   ): Promise<UploadResult> {
      return this.uploadImage(
         `portal-favicons/${portalName}`,
         file,
         'invalid_favicon_file'
      );
   }

   uploadImage(
      purpose: string,
      file: StoredUploadFile,
      invalidFileCode: string
   ): Promise<UploadResult> {
      if (!isValidImageAsset(file)) {
         throw new ApplicationError(invalidFileCode, 'bad_request');
      }
      return this.uploadObject(purpose, file);
   }

   async uploadObject(
      purpose: string,
      file: StoredUploadFile
   ): Promise<UploadResult> {
      return this.upload(purpose, file);
   }

   uploadFile(purpose: string, file: StoredUploadFile): Promise<UploadResult> {
      return this.upload(purpose, file, 'file');
   }

   private async upload(
      purpose: string,
      file: StoredUploadFile,
      kind?: ObjectAssetRecord['kind']
   ): Promise<UploadResult> {
      const upload = this.prepareUpload(purpose, file, kind);
      await this.createPending(upload);

      try {
         const result = await this.metadoc.upload({
            kind: upload.kind,
            fileName: upload.fileName,
            contentType: upload.contentType,
            buffer: upload.buffer,
            requestId: upload.requestId
         });
         const stored = await this.completeUpload(upload.assetId, result);
         if (!stored?.refId) {
            throw this.metadataError('complete-upload');
         }
         return {
            key: stored.assetId,
            url: this.assetUrl(stored.assetId)
         };
      } catch (error) {
         await this.assets
            .markFailed(upload.assetId, errorCode(error))
            .catch(() => undefined);
         throw error;
      }
   }

   async read(assetId: string): Promise<ReadResult> {
      const asset = await this.findReadable(normalizeAssetId(assetId));
      if (!asset?.refId) {
         throw new ApplicationError('storage_object_not_found', 'not_found');
      }
      const object = await this.metadoc.download(asset.kind, asset.refId);
      return {
         body: object.body,
         contentType: asset.contentType ?? object.contentType,
         fileName: asset.originalName,
         purpose: asset.purpose,
         ...(object.etag ? { etag: object.etag } : {})
      };
   }

   async deleteObject(assetId: string): Promise<void> {
      const normalizedAssetId = normalizeAssetId(assetId);
      try {
         await this.assets.markUnreferenced(normalizedAssetId);
      } catch (cause) {
         throw this.metadataError('mark-unreferenced', cause);
      }
   }

   private async createPending(upload: PreparedUpload): Promise<void> {
      try {
         await this.assets.createUploading({
            assetId: upload.assetId,
            kind: upload.kind,
            purpose: upload.purpose,
            originalName: upload.fileName,
            contentType: upload.contentType,
            sizeBytes: upload.sizeBytes,
            sha256: upload.sha256,
            upstreamRequestId: upload.requestId
         });
      } catch (cause) {
         throw this.metadataError('create-upload', cause);
      }
   }

   private async completeUpload(
      assetId: string,
      result: Awaited<ReturnType<MetadocClient['upload']>>
   ): Promise<ObjectAssetRecord | null> {
      try {
         return await this.assets.markActive(assetId, {
            refId: result.refId,
            upstreamResponseRequestId: result.responseRequestId,
            upstreamCreatedAt: result.createdAt,
            ...(result.updatedAt ? { upstreamUpdatedAt: result.updatedAt } : {})
         });
      } catch (cause) {
         throw this.metadataError('complete-upload', cause);
      }
   }

   private async findReadable(
      assetId: string
   ): Promise<ObjectAssetRecord | null> {
      try {
         return await this.assets.findReadable(assetId);
      } catch (cause) {
         throw this.metadataError('resolve-read', cause);
      }
   }

   private prepareUpload(
      purpose: string,
      file: StoredUploadFile,
      kind?: ObjectAssetRecord['kind']
   ): PreparedUpload {
      if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
         throw new ApplicationError('storage_file_empty', 'bad_request');
      }
      if (file.buffer.length > this.maxUploadBytes) {
         throw new ApplicationError('storage_object_too_large', 'too_large');
      }

      const contentType = normalizeContentType(file.mimetype);
      return {
         assetId: randomUUID(),
         requestId: randomUUID(),
         kind: kind ?? (IMAGE_TYPES.has(contentType) ? 'image' : 'file'),
         purpose: normalizePurpose(purpose),
         fileName: normalizeFileName(file.originalname),
         contentType,
         sizeBytes: file.buffer.length,
         sha256: createHash('sha256').update(file.buffer).digest('hex'),
         buffer: file.buffer
      };
   }

   private assetUrl(assetId: string): string {
      return `/api/assets/${encodeURIComponent(assetId)}`;
   }

   private metadataError(operation: string, cause?: unknown): ApplicationError {
      const causeCode = nestedErrorCode(cause);
      return new ApplicationError(
         'storage_metadata_persistence_failed',
         'internal',
         {
            cause,
            diagnostics: {
               boundary: 'application',
               component: 'object-storage-registry',
               operation,
               failureKind: 'database',
               retryable: true,
               ...(causeCode ? { causeCode } : {})
            }
         }
      );
   }
}

function normalizeAssetId(value: string): string {
   const assetId = value.trim();
   if (!ASSET_ID_PATTERN.test(assetId)) {
      throw new ApplicationError('invalid_storage_asset_id', 'bad_request');
   }
   return assetId;
}

function normalizeContentType(value: string): string {
   const contentType = value.trim().toLowerCase();
   return CONTENT_TYPE_PATTERN.test(contentType)
      ? contentType
      : 'application/octet-stream';
}

function normalizeFileName(value: string): string {
   return (
      value
         .trim()
         .toLowerCase()
         .replace(/[^a-z0-9._-]+/g, '-')
         .replace(/^-|-$/g, '')
         .slice(0, 180) || 'file'
   );
}

function normalizePurpose(value: string): string {
   return (
      value
         .split('/')
         .map(normalizeFileName)
         .filter(Boolean)
         .join('/')
         .slice(0, 300) || 'assets'
   );
}

function positiveInteger(value: string): number {
   const parsed = Number(value);
   if (Number.isInteger(parsed) && parsed > 0) return parsed;
   throw new Error('invalid_metadoc_max_upload_bytes');
}

function errorCode(error: unknown): string {
   return error instanceof ApplicationError
      ? error.code
      : 'storage_upload_failed';
}

function nestedErrorCode(error: unknown): string {
   let value = error;
   for (let depth = 0; depth < 3 && isRecord(value); depth += 1) {
      if (typeof value['code'] === 'string') {
         return value['code'].slice(0, 80);
      }
      value = value['cause'];
   }
   return '';
}
