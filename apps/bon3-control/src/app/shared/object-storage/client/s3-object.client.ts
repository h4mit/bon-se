import { addAbortSignal, Readable } from 'node:stream';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import {
   GetObjectCommand,
   PutObjectCommand,
   S3Client,
   S3ServiceException
} from '@aws-sdk/client-s3';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';
import { ApplicationError } from '../../errors/application-error';
import type { ApplicationErrorCategory } from '../../errors/types/application-error.types';
import type { StoredObjectReference } from '../types/object-asset.repository.types';
import type { PreparedUpload } from '../types/object-storage.service.types';
import type { S3Download } from '../types/s3.client.types';

export function createS3Client(): S3Client {
   return new S3Client({
      endpoint: requiredEnvironmentVariable('S3_ENDPOINT'),
      region: requiredEnvironmentVariable('S3_REGION'),
      credentials: {
         accessKeyId: requiredEnvironmentVariable('S3_ACCESS_KEY_ID'),
         secretAccessKey: requiredEnvironmentVariable('S3_SECRET_ACCESS_KEY')
      },
      forcePathStyle: true,
      maxAttempts: 1
   });
}

@Injectable()
export class S3ObjectClient implements OnModuleDestroy {
   private readonly bucket = requiredEnvironmentVariable('S3_BUCKET');
   private readonly timeoutMs = Number(
      requiredEnvironmentVariable('S3_TIMEOUT_MS')
   );
   private readonly maxReadBytes = Number(
      requiredEnvironmentVariable('S3_MAX_READ_BYTES')
   );
   constructor(private readonly client: S3Client) {}

   onModuleDestroy(): void {
      this.client.destroy();
   }

   async upload(upload: PreparedUpload): Promise<StoredObjectReference> {
      const key = `assets/${upload.assetId}`;
      const signal = AbortSignal.timeout(this.timeoutMs);
      try {
         const result = await this.client.send(
            new PutObjectCommand({
               Bucket: this.bucket,
               Key: key,
               ContentType: upload.contentType,
               ContentLength: upload.sizeBytes,
               ChecksumSHA256: Buffer.from(upload.sha256, 'hex').toString(
                  'base64'
               ),
               Body: upload.buffer,
               IfNoneMatch: '*'
            }),
            { abortSignal: signal }
         );
         return {
            refId: key,
            ...(result.$metadata.requestId
               ? { upstreamResponseRequestId: result.$metadata.requestId }
               : {}),
            upstreamCreatedAt: new Date()
         };
      } catch (error) {
         throw storageError(error, 'upload', signal);
      }
   }

   async download(key: string): Promise<S3Download> {
      const signal = AbortSignal.timeout(this.timeoutMs);
      try {
         const result = await this.client.send(
            new GetObjectCommand({
               Bucket: this.bucket,
               Key: key
            }),
            { abortSignal: signal }
         );
         if (!(result.Body instanceof Readable)) {
            throw new ApplicationError('s3_invalid_response', 'bad_gateway');
         }
         const stream = addAbortSignal(signal, result.Body);
         try {
            if ((result.ContentLength ?? 0) > this.maxReadBytes) {
               throw new ApplicationError(
                  'storage_object_too_large',
                  'too_large'
               );
            }
            const chunks: Uint8Array[] = [];
            let size = 0;
            for await (const chunk of stream as AsyncIterable<Uint8Array>) {
               size += chunk.byteLength;
               if (size > this.maxReadBytes) {
                  throw new ApplicationError(
                     'storage_object_too_large',
                     'too_large'
                  );
               }
               chunks.push(chunk);
            }
            return {
               body: Buffer.concat(chunks, size),
               ...(result.ContentType
                  ? { contentType: result.ContentType }
                  : {}),
               ...(result.ETag ? { etag: result.ETag } : {})
            };
         } finally {
            stream.destroy();
         }
      } catch (error) {
         throw storageError(error, 'read', signal);
      }
   }
}

function storageError(
   error: unknown,
   operation: 'upload' | 'read',
   signal: AbortSignal
): ApplicationError {
   if (error instanceof ApplicationError) return error;
   const status =
      error instanceof S3ServiceException
         ? error.$metadata.httpStatusCode
         : undefined;
   let code = 's3_connection_failed';
   let category: ApplicationErrorCategory = 'unavailable';
   let reason = 'connection';
   if (
      signal.aborted ||
      (error instanceof Error && error.name === 'AbortError')
   ) {
      code = 's3_timeout';
      category = 'timeout';
      reason = 'timeout';
   } else if (
      status === 404 &&
      operation === 'read' &&
      error instanceof Error &&
      error.name !== 'NoSuchBucket'
   ) {
      code = 'storage_object_not_found';
      category = 'not_found';
      reason = 'object_not_found';
   } else if (status === 401 || status === 403) {
      code = 's3_authentication_failed';
      category = 'bad_gateway';
      reason = 'authentication_rejected';
   } else if (status === 429 || status === 503) {
      code = 's3_rate_limited';
      reason = 'upstream_unavailable';
   } else if (status !== undefined) {
      code = 's3_upstream_error';
      category = 'bad_gateway';
      reason = 'upstream_error';
   }
   return new ApplicationError(code, category, {
      diagnostics: {
         boundary: 'dependency',
         component: 'object-storage',
         dependency: 's3',
         operation,
         failureKind: reason,
         retryable:
            category === 'timeout' ||
            category === 'unavailable' ||
            (status ?? 0) >= 500,
         ...(status === undefined ? {} : { upstreamStatus: status })
      }
   });
}
