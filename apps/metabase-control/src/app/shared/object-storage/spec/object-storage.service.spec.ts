import { ObjectStorageService } from '../service/object-storage.service';
import type { ObjectAssetRepository } from '../repository/object-asset.repository';
import type { ObjectAssetRecord } from '../types/object-asset.repository.types';
import { MetadocClient } from '../client/metadoc.client';
import { strToU8, zipSync } from 'fflate';

const ASSET_ID = '7f7a9b4c-940b-4de2-9ae2-1acc17e4a778';
const REF_ID = 'AAAAAAAAAAEAAAAAAAAAAQ';
const CREATED_AT = '2026-08-15T08:00:00.000Z';

describe('ObjectStorageService', () => {
   const original = { ...process.env };
   let repository: jest.Mocked<
      Pick<
         ObjectAssetRepository,
         | 'createUploading'
         | 'markActive'
         | 'markFailed'
         | 'findReadable'
         | 'markUnreferenced'
      >
   >;

   beforeEach(() => {
      process.env.METADOC_API_KEY = 'metadoc-test-api-key';
      repository = {
         createUploading: jest.fn().mockResolvedValue(undefined),
         markActive: jest.fn(),
         markFailed: jest.fn().mockResolvedValue(undefined),
         findReadable: jest.fn(),
         markUnreferenced: jest.fn().mockResolvedValue(undefined)
      };
      repository.markActive.mockImplementation((assetId, input) =>
         Promise.resolve(
            record({
               assetId,
               refId: input.refId,
               upstreamResponseRequestId: input.upstreamResponseRequestId,
               upstreamCreatedAt: input.upstreamCreatedAt.toISOString(),
               ...(input.upstreamUpdatedAt
                  ? {
                       upstreamUpdatedAt: input.upstreamUpdatedAt.toISOString()
                    }
                  : {})
            })
         )
      );
   });

   afterEach(() => {
      jest.restoreAllMocks();
      process.env = { ...original };
   });

   it('uploads files through the documented admin endpoint and persists refId metadata', async () => {
      const fetchSpy = jest
         .spyOn(global, 'fetch')
         .mockResolvedValue(
            uploadResponse({ refId: REF_ID, createdAt: CREATED_AT })
         );

      const result = await service(repository).uploadObject(
         'widgets/demo/1.0.0',
         {
            originalname: 'widget.js',
            mimetype: 'text/javascript',
            buffer: Buffer.from('export {};')
         }
      );

      expect(result).toEqual({
         key: expect.any(String),
         url: `/api/assets/${result.key}`
      });
      expect(repository.createUploading).toHaveBeenCalledWith(
         expect.objectContaining({
            kind: 'file',
            purpose: 'widgets/demo/1.0.0',
            sha256: expect.stringMatching(/^[a-f0-9]{64}$/)
         })
      );
      expect(repository.markActive).toHaveBeenCalledWith(
         result.key,
         expect.objectContaining({ refId: REF_ID })
      );

      const [url, options] = fetchSpy.mock.calls[0] ?? [];
      expect(String(url)).toBe('http://127.0.0.1:4400/v1/admin/files/upload');
      expect(options).toEqual(
         expect.objectContaining({
            method: 'POST',
            headers: expect.objectContaining({
               'x-api-key': 'metadoc-test-api-key',
               'x-accept-language': 'fa',
               'x-request-id': expect.any(String)
            }),
            body: expect.any(FormData)
         })
      );
      const form = options?.body as FormData;
      expect(form.has('file')).toBe(true);
      expect(form.has('prefix')).toBe(false);
   });

   it('uses the admin image endpoint only for Metadoc-supported image types', async () => {
      const fetchSpy = jest
         .spyOn(global, 'fetch')
         .mockResolvedValue(
            uploadResponse({ refId: REF_ID, createdAt: CREATED_AT })
         );

      await service(repository).uploadObject('portal-logos/demo', {
         originalname: 'logo.png',
         mimetype: 'image/png',
         buffer: Buffer.from('png')
      });

      expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
         'http://127.0.0.1:4400/v1/admin/images/upload'
      );
      expect(repository.createUploading).toHaveBeenCalledWith(
         expect.objectContaining({ kind: 'image' })
      );
   });

   it('can force an image through the Metadoc file endpoint', async () => {
      const fetchSpy = jest
         .spyOn(global, 'fetch')
         .mockResolvedValue(
            uploadResponse({ refId: REF_ID, createdAt: CREATED_AT })
         );

      await service(repository).uploadFile('page-icons/demo/home', {
         originalname: 'icon.png',
         mimetype: 'image/png',
         buffer: Buffer.from('png')
      });

      expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
         'http://127.0.0.1:4400/v1/admin/files/upload'
      );
      expect(repository.createUploading).toHaveBeenCalledWith(
         expect.objectContaining({ kind: 'file', contentType: 'image/png' })
      );
   });

   it('round-trips a page .lottie as a file with its canonical content type', async () => {
      const bytes = Buffer.from(
         zipSync({
            'manifest.json': strToU8(
               JSON.stringify({ version: '1', animations: [{ id: 'icon' }] })
            ),
            'animations/icon.json': strToU8('{"v":"5.12.0","layers":[]}')
         })
      );
      const fetchSpy = jest
         .spyOn(global, 'fetch')
         .mockResolvedValueOnce(
            uploadResponse({ refId: REF_ID, createdAt: CREATED_AT })
         )
         .mockResolvedValueOnce(
            new Response(Uint8Array.from(bytes), {
               status: 200,
               headers: { 'content-type': 'application/octet-stream' }
            })
         );
      const storage = service(repository);
      const uploaded = await storage.uploadFile('page-icons/demo/home', {
         originalname: 'icon.lottie',
         mimetype: 'application/zip+dotlottie',
         buffer: bytes
      });

      expect(repository.createUploading).toHaveBeenCalledWith(
         expect.objectContaining({
            assetId: uploaded.key,
            purpose: 'page-icons/demo/home',
            kind: 'file',
            originalName: 'icon.lottie',
            contentType: 'application/zip+dotlottie'
         })
      );
      expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
         'http://127.0.0.1:4400/v1/admin/files/upload'
      );
      const uploadOptions = fetchSpy.mock.calls[0]?.[1];
      const form = uploadOptions?.body as FormData;
      expect((form.get('file') as File).type).toBe('application/zip+dotlottie');

      repository.findReadable.mockResolvedValue(
         record({
            assetId: uploaded.key,
            kind: 'file',
            purpose: 'page-icons/demo/home',
            originalName: 'icon.lottie',
            contentType: 'application/zip+dotlottie'
         })
      );
      await expect(storage.read(uploaded.key)).resolves.toEqual({
         body: bytes,
         contentType: 'application/zip+dotlottie',
         fileName: 'icon.lottie',
         purpose: 'page-icons/demo/home'
      });
      expect(repository.findReadable).toHaveBeenCalledWith(uploaded.key);
      expect(String(fetchSpy.mock.calls[1]?.[0])).toBe(
         `http://127.0.0.1:4400/v1/files/download/${REF_ID}`
      );
   });

   it('resolves a local assetId before downloading and never sends the API key on reads', async () => {
      repository.findReadable.mockResolvedValue(
         record({ kind: 'image', contentType: 'image/png' })
      );
      const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(
         new Response('asset', {
            status: 200,
            headers: {
               'content-type': 'image/png',
               etag: 'asset-etag'
            }
         })
      );

      const result = await service(repository).read(ASSET_ID);

      expect(result).toEqual({
         body: Buffer.from('asset'),
         contentType: 'image/png',
         fileName: 'widget.js',
         purpose: 'widgets/demo/1.0.0',
         etag: 'asset-etag'
      });
      const [url, options] = fetchSpy.mock.calls[0] ?? [];
      expect(String(url)).toBe(
         `http://127.0.0.1:4400/v1/images/download/${REF_ID}`
      );
      expect(options?.headers).not.toHaveProperty('x-api-key');
   });

   it('returns not-found for an unknown local asset without calling Metadoc', async () => {
      repository.findReadable.mockResolvedValue(null);
      const fetchSpy = jest.spyOn(global, 'fetch');

      await expect(service(repository).read(ASSET_ID)).rejects.toMatchObject({
         code: 'storage_object_not_found',
         category: 'not_found'
      });
      expect(fetchSpy).not.toHaveBeenCalled();
   });

   it('marks deleted references locally because Metadoc v1 has no delete endpoint', async () => {
      const fetchSpy = jest.spyOn(global, 'fetch');

      await service(repository).deleteObject(ASSET_ID);

      expect(repository.markUnreferenced).toHaveBeenCalledWith(ASSET_ID);
      expect(fetchSpy).not.toHaveBeenCalled();
   });

   it('marks pending metadata failed when Metadoc rejects an upload', async () => {
      jest
         .spyOn(global, 'fetch')
         .mockResolvedValue(new Response(null, { status: 401 }));

      await expect(
         service(repository).uploadObject('widgets/demo', {
            originalname: 'widget.js',
            mimetype: 'text/javascript',
            buffer: Buffer.from('export {};')
         })
      ).rejects.toMatchObject({
         code: 'metadoc_authentication_failed',
         category: 'bad_gateway'
      });
      expect(repository.markFailed).toHaveBeenCalledWith(
         expect.any(String),
         'metadoc_authentication_failed'
      );
   });

   it('rejects malformed successful responses without exposing upstream bodies', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: {} }), {
            status: 201
         })
      );

      await expect(
         service(repository).uploadObject('widgets/demo', {
            originalname: 'widget.js',
            mimetype: 'text/javascript',
            buffer: Buffer.from('export {};')
         })
      ).rejects.toMatchObject({
         code: 'metadoc_invalid_response',
         diagnostics: { failureKind: 'invalid_response' }
      });
   });

   it('maps aborts and DNS failures at the Metadoc dependency boundary', async () => {
      repository.findReadable.mockResolvedValue(record());
      const aborted = new Error('aborted');
      aborted.name = 'AbortError';
      const fetchSpy = jest
         .spyOn(global, 'fetch')
         .mockRejectedValueOnce(aborted);

      await expect(service(repository).read(ASSET_ID)).rejects.toMatchObject({
         code: 'metadoc_timeout',
         diagnostics: { failureKind: 'timeout', retryable: true }
      });

      const dnsError = Object.assign(new TypeError('fetch failed'), {
         cause: Object.assign(new Error('getaddrinfo failed'), {
            code: 'ENOTFOUND'
         })
      });
      fetchSpy.mockRejectedValueOnce(dnsError);
      await expect(service(repository).read(ASSET_ID)).rejects.toMatchObject({
         code: 'metadoc_dns_failed',
         diagnostics: { failureKind: 'dns', causeCode: 'ENOTFOUND' }
      });
   });

   it('maps an invalid Metadoc base URL to an explicit configuration error', async () => {
      process.env.METADOC_BASE_URL = '192.168.34.252:8000';
      const fetchSpy = jest.spyOn(global, 'fetch');

      await expect(
         service(repository).uploadObject('portal-logos/demo', {
            originalname: 'logo.svg',
            mimetype: 'image/svg+xml',
            buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')
         })
      ).rejects.toMatchObject({
         code: 'metadoc_configuration_invalid',
         category: 'unavailable',
         diagnostics: {
            dependency: 'metadoc',
            failureKind: 'configuration',
            retryable: false
         }
      });
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(repository.markFailed).toHaveBeenCalledWith(
         expect.any(String),
         'metadoc_configuration_invalid'
      );
   });

   it('rejects invalid local identifiers before querying persistence', async () => {
      await expect(service(repository).read('../secret')).rejects.toMatchObject(
         {
            code: 'invalid_storage_asset_id',
            category: 'bad_request'
         }
      );
      expect(repository.findReadable).not.toHaveBeenCalled();
   });
});

function service(
   repository: jest.Mocked<
      Pick<
         ObjectAssetRepository,
         | 'createUploading'
         | 'markActive'
         | 'markFailed'
         | 'findReadable'
         | 'markUnreferenced'
      >
   >
): ObjectStorageService {
   return new ObjectStorageService(repository, new MetadocClient());
}

function record(overrides: Partial<ObjectAssetRecord> = {}): ObjectAssetRecord {
   return {
      assetId: ASSET_ID,
      refId: REF_ID,
      kind: 'file',
      purpose: 'widgets/demo/1.0.0',
      originalName: 'widget.js',
      contentType: 'text/javascript',
      sizeBytes: 10,
      sha256: 'a'.repeat(64),
      status: 'active',
      upstreamRequestId: 'request-id',
      upstreamResponseRequestId: 'metadoc-response-id',
      upstreamCreatedAt: CREATED_AT,
      ...overrides
   };
}

function uploadResponse(data: {
   refId: string;
   createdAt: string;
   updatedAt?: string;
}): Response {
   return new Response(
      JSON.stringify({
         requestId: 'metadoc-response-id',
         code: 201,
         success: true,
         error: null,
         data
      }),
      {
         status: 201,
         headers: {
            'content-type': 'application/json',
            'x-request-id': 'metadoc-response-id'
         }
      }
   );
}
