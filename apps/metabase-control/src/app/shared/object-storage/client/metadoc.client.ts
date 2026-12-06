import type {
   MetadocOperation,
   MetadocObjectKind,
   MetadocUploadResult,
   MetadocDownloadResult,
   UploadEnvelope
} from '../types/metadoc.client.types';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
   currentRequestId,
   currentRequestLanguage
} from '../../../observability/request-context/middleware/request-context.middleware';
import { ApplicationError } from '../../errors/application-error';
import { isRecord } from '@metabase-workspace/control/validators';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';

const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/;

@Injectable()
export class MetadocClient {
   private readonly baseUrl = requiredEnvironmentVariable('METADOC_BASE_URL');
   private readonly apiPrefix =
      requiredEnvironmentVariable('METADOC_API_PREFIX');
   private readonly apiKey = requiredEnvironmentVariable('METADOC_API_KEY');
   private readonly timeoutMs = positiveInteger(
      requiredEnvironmentVariable('METADOC_TIMEOUT_MS')
   );
   private readonly maxReadBytes = positiveInteger(
      requiredEnvironmentVariable('METADOC_MAX_READ_BYTES')
   );
   private readonly maxMetadataBytes = positiveInteger(
      requiredEnvironmentVariable('METADOC_MAX_METADATA_BYTES')
   );

   async upload(input: {
      kind: MetadocObjectKind;
      fileName: string;
      contentType: string;
      buffer: Buffer;
      requestId: string;
   }): Promise<MetadocUploadResult> {
      const form = new FormData();
      form.set(
         'file',
         new Blob([Uint8Array.from(input.buffer)], {
            type: input.contentType
         }),
         input.fileName
      );
      const resource = input.kind === 'image' ? 'images' : 'files';
      const response = await this.request(
         this.endpoint(`/admin/${resource}/upload`),
         {
            method: 'POST',
            headers: this.headers('application/json', input.requestId, true),
            body: form
         },
         'upload'
      );
      this.assertSuccess(response, 'upload');
      return this.parseUpload(response);
   }

   async download(
      kind: MetadocObjectKind,
      refId: string
   ): Promise<MetadocDownloadResult> {
      const resource = kind === 'image' ? 'images' : 'files';
      const response = await this.request(
         this.endpoint(`/${resource}/download/${encodeURIComponent(refId)}`),
         {
            method: 'GET',
            headers: this.headers(
               'application/octet-stream',
               currentRequestId() ?? randomUUID(),
               false
            )
         },
         'read'
      );
      this.assertSuccess(response, 'read');
      return {
         body: await this.readBody(response, this.maxReadBytes),
         ...(response.headers.get('content-type')
            ? { contentType: response.headers.get('content-type') ?? undefined }
            : {}),
         ...(response.headers.get('etag')
            ? { etag: response.headers.get('etag') ?? undefined }
            : {})
      };
   }

   private async parseUpload(response: Response): Promise<MetadocUploadResult> {
      let body: Buffer;
      try {
         body = await this.readBody(response, this.maxMetadataBytes);
      } catch {
         throw this.invalidResponse(response);
      }

      let value: unknown;
      try {
         value = JSON.parse(body.toString('utf8'));
      } catch {
         throw this.invalidResponse(response);
      }
      if (!isUploadEnvelope(value)) throw this.invalidResponse(response);

      const createdAt = validDate(value.data.createdAt);
      const updatedAt = value.data.updatedAt
         ? validDate(value.data.updatedAt)
         : undefined;
      if (!createdAt || (value.data.updatedAt && !updatedAt)) {
         throw this.invalidResponse(response);
      }
      return {
         refId: value.data.refId.trim(),
         responseRequestId: value.requestId,
         createdAt,
         ...(updatedAt ? { updatedAt } : {})
      };
   }

   private async request(
      url: URL,
      init: RequestInit,
      operation: MetadocOperation
   ): Promise<Response> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
         return await fetch(url, { ...init, signal: controller.signal });
      } catch (cause) {
         if (cause instanceof Error && cause.name === 'AbortError') {
            throw this.error(
               'metadoc_timeout',
               'timeout',
               operation,
               'timeout',
               undefined,
               true,
               cause
            );
         }
         const network = networkFailure(cause);
         throw this.error(
            network.code,
            'unavailable',
            operation,
            network.kind,
            undefined,
            true,
            cause
         );
      } finally {
         clearTimeout(timer);
      }
   }

   private assertSuccess(
      response: Response,
      operation: MetadocOperation
   ): void {
      if (!response.ok) {
         if (response.status === 413) {
            throw this.error(
               'storage_object_too_large',
               'too_large',
               operation,
               'payload_too_large',
               response,
               false
            );
         }
         if (operation === 'read' && response.status === 404) {
            throw this.error(
               'storage_object_not_found',
               'not_found',
               operation,
               'object_not_found',
               response,
               false
            );
         }
         if (response.status === 401 || response.status === 403) {
            throw this.error(
               'metadoc_authentication_failed',
               'bad_gateway',
               operation,
               'authentication_rejected',
               response,
               false
            );
         }
         if (response.status === 429) {
            throw this.error(
               'metadoc_rate_limited',
               'unavailable',
               operation,
               'rate_limited',
               response,
               true
            );
         }
         if (response.status >= 500) {
            throw this.error(
               'metadoc_upstream_error',
               'bad_gateway',
               operation,
               'upstream_error',
               response,
               true
            );
         }
         throw this.error(
            'metadoc_request_rejected',
            'bad_gateway',
            operation,
            'request_rejected',
            response,
            false
         );
      }
   }

   private invalidResponse(response: Response): ApplicationError {
      return this.error(
         'metadoc_invalid_response',
         'bad_gateway',
         'upload',
         'invalid_response',
         response,
         false
      );
   }

   private error(
      code: string,
      category:
         'not_found' | 'too_large' | 'bad_gateway' | 'unavailable' | 'timeout',
      operation: MetadocOperation,
      failureKind: string,
      response?: Response,
      retryable = false,
      cause?: unknown
   ): ApplicationError {
      const upstreamRequestId = safeRequestId(
         response?.headers.get('x-request-id')
      );
      const upstreamStatus = response?.status;
      const causeCode = errorCode(cause);
      return new ApplicationError(code, category, {
         cause,
         details: {
            boundary: 'dependency',
            dependency: 'metadoc',
            operation,
            reason: failureKind,
            retryable,
            ...(upstreamStatus === undefined ? {} : { upstreamStatus }),
            ...(upstreamRequestId ? { upstreamRequestId } : {})
         },
         diagnostics: {
            boundary: 'dependency',
            component: 'object-storage',
            dependency: 'metadoc',
            operation,
            failureKind,
            retryable,
            ...(upstreamStatus === undefined ? {} : { upstreamStatus }),
            ...(upstreamRequestId ? { upstreamRequestId } : {}),
            ...(causeCode ? { causeCode } : {})
         }
      });
   }

   private configurationError(
      code = 'metadoc_api_key_missing',
      cause?: unknown
   ): ApplicationError {
      return this.error(
         code,
         'unavailable',
         'upload',
         'configuration',
         undefined,
         false,
         cause
      );
   }

   private async readBody(
      response: Response,
      maxBytes: number
   ): Promise<Buffer> {
      const declaredLength = Number(response.headers.get('content-length'));
      if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
         throw new ApplicationError('storage_object_too_large', 'too_large');
      }
      if (!response.body) return Buffer.alloc(0);

      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
         const { done, value } = await reader.read();
         if (done) break;
         total += value.byteLength;
         if (total > maxBytes) {
            await reader.cancel('storage_object_too_large');
            throw new ApplicationError('storage_object_too_large', 'too_large');
         }
         chunks.push(value);
      }
      return Buffer.concat(
         chunks.map(chunk => Buffer.from(chunk)),
         total
      );
   }

   private endpoint(path: string): URL {
      try {
         const base = new URL(`${this.baseUrl.replace(/\/+$/, '')}/`);
         if (!['http:', 'https:'].includes(base.protocol)) {
            throw new TypeError('unsupported Metadoc protocol');
         }
         const prefix = this.apiPrefix.replace(/^\/+|\/+$/g, '');
         return new URL(`${prefix}${path}`, base);
      } catch (cause) {
         throw this.configurationError('metadoc_configuration_invalid', cause);
      }
   }

   private headers(
      accept: string,
      requestId: string,
      authenticated: boolean
   ): Record<string, string> {
      return {
         accept,
         'x-accept-language': currentRequestLanguage(),
         'x-request-id': requestId,
         ...(authenticated ? { 'x-api-key': this.apiKey } : {})
      };
   }
}

function isUploadEnvelope(value: unknown): value is UploadEnvelope {
   if (!isRecord(value) || value['success'] !== true) return false;
   if (
      typeof value['requestId'] !== 'string' ||
      !SAFE_REQUEST_ID.test(value['requestId']) ||
      !isRecord(value['data'])
   ) {
      return false;
   }
   const data = value['data'];
   return (
      nonEmptyString(data['refId']) &&
      data['refId'].length <= 512 &&
      !/[\u0000-\u001f\u007f]/.test(data['refId']) &&
      nonEmptyString(data['createdAt']) &&
      (data['updatedAt'] === undefined || nonEmptyString(data['updatedAt']))
   );
}

function validDate(value: string): Date | null {
   const date = new Date(value);
   return Number.isNaN(date.getTime()) ? null : date;
}

function networkFailure(cause: unknown): { code: string; kind: string } {
   const code = errorCode(cause);
   if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
      return { code: 'metadoc_dns_failed', kind: 'dns' };
   }
   if (
      code.startsWith('CERT_') ||
      code.startsWith('ERR_TLS_') ||
      code === 'DEPTH_ZERO_SELF_SIGNED_CERT' ||
      code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE'
   ) {
      return { code: 'metadoc_tls_failed', kind: 'tls' };
   }
   return {
      code: 'metadoc_connection_failed',
      kind: code ? 'network' : 'connection'
   };
}

function errorCode(error: unknown): string {
   let value = error;
   for (let depth = 0; depth < 3 && isRecord(value); depth += 1) {
      if (typeof value['code'] === 'string') {
         return value['code'].slice(0, 80);
      }
      value = value['cause'];
   }
   return '';
}

function safeRequestId(value: string | null | undefined): string {
   return value && SAFE_REQUEST_ID.test(value) ? value : '';
}

function positiveInteger(value: string): number {
   const parsed = Number(value);
   if (Number.isInteger(parsed) && parsed > 0) return parsed;
   throw new Error('invalid_metadoc_numeric_environment_variable');
}

function nonEmptyString(value: unknown): value is string {
   return typeof value === 'string' && value.trim().length > 0;
}
