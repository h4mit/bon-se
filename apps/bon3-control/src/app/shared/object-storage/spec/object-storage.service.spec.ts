import { createHash } from 'node:crypto';
import {
   createServer,
   type IncomingMessage,
   type ServerResponse
} from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createS3Client, S3ObjectClient } from '../client/s3-object.client';
import type { ObjectAssetRepository } from '../repository/object-asset.repository';
import { ObjectStorageService } from '../service/object-storage.service';
import type { ObjectAssetRecord } from '../types/object-asset.repository.types';

const ASSET_ID = '7f7a9b4c-940b-4de2-9ae2-1acc17e4a778';
const file = {
   originalname: 'icon.lottie',
   mimetype: 'application/zip+dotlottie',
   buffer: Buffer.from('widget data')
};

describe('S3 object storage', () => {
   let handler: (req: IncomingMessage, res: ServerResponse) => void;
   const server = createServer((req, res) => handler(req, res));
   const original = { ...process.env };
   let client: S3ObjectClient;
   const assets: jest.Mocked<ObjectAssetRepository> = {
      createUploading: jest.fn(),
      markActive: jest.fn(),
      markFailed: jest.fn(),
      findReadable: jest.fn(),
      markUnreferenced: jest.fn()
   };

   beforeAll(async () => {
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
   });
   beforeEach(() => {
      Object.assign(process.env, {
         S3_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
         S3_BUCKET: 'bon3-test',
         S3_REGION: 'us-east-1',
         S3_ACCESS_KEY_ID: 'fixture-access',
         S3_SECRET_ACCESS_KEY: 'fixture-secret',
         S3_TIMEOUT_MS: '3000',
         S3_MAX_READ_BYTES: '32',
         S3_MAX_UPLOAD_BYTES: '32'
      });
      assets.markActive.mockImplementation((assetId, reference) =>
         Promise.resolve(record({ assetId, refId: reference.refId }))
      );
      assets.markFailed.mockResolvedValue(undefined);
      client = new S3ObjectClient(createS3Client());
   });
   afterEach(() => {
      client.onModuleDestroy();
      jest.clearAllMocks();
      process.env = { ...original };
   });
   afterAll(async () => {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
   });

   it('signs private writes and reads, preserves MIME and returns an immutable Bon3 URL', async () => {
      const requests: {
         method?: string;
         url?: string;
         authorization?: string;
         contentType?: string;
         checksum?: string | string[];
         condition?: string;
      }[] = [];
      let received = Buffer.alloc(0);
      handler = (req, res) => {
         requests.push({
            method: req.method,
            url: req.url?.split('?')[0],
            authorization: req.headers.authorization,
            contentType: req.headers['content-type'],
            checksum: req.headers['x-amz-checksum-sha256'],
            condition: req.headers['if-none-match']
         });
         if (req.method === 'PUT') {
            const chunks: Buffer[] = [];
            req.on('data', chunk => chunks.push(chunk));
            req.on('end', () => {
               received = Buffer.concat(chunks);
               res.setHeader('x-amz-request-id', 'fixture-request');
               res.end();
            });
         } else {
            res.setHeader('content-type', 'application/octet-stream');
            res.setHeader('etag', '"example"');
            res.end(received);
         }
      };
      const storage = new ObjectStorageService(assets, client);
      const uploaded = await storage.uploadFile('page-icons/demo/home', file);
      expect(uploaded.url).toBe(`/api/assets/${uploaded.key}`);
      const key = `assets/${uploaded.key}`;
      expect(assets.createUploading).toHaveBeenCalledWith(
         expect.objectContaining({
            assetId: uploaded.key,
            kind: 'file',
            contentType: file.mimetype
         })
      );
      expect(assets.markActive).toHaveBeenCalledWith(
         uploaded.key,
         expect.objectContaining({
            refId: key,
            upstreamResponseRequestId: 'fixture-request'
         })
      );
      assets.findReadable.mockResolvedValue(
         record({ assetId: uploaded.key, refId: key })
      );
      await expect(storage.read(uploaded.key)).resolves.toMatchObject({
         body: file.buffer,
         contentType: file.mimetype,
         etag: '"example"'
      });
      expect(requests).toEqual([
         expect.objectContaining({
            method: 'PUT',
            contentType: file.mimetype,
            condition: '*',
            checksum: createHash('sha256').update(file.buffer).digest('base64'),
            url: `/bon3-test/${key}`,
            authorization: expect.stringContaining('AWS4-HMAC-SHA256')
         }),
         expect.objectContaining({
            method: 'GET',
            url: `/bon3-test/${key}`,
            authorization: expect.stringContaining('AWS4-HMAC-SHA256')
         })
      ]);
   });

   it('resolves migrated legacy records by their stable asset ID and keeps unreferenced bytes readable', async () => {
      const urls: string[] = [];
      handler = (req, res) => {
         urls.push(req.url ?? '');
         res.end('legacy bytes');
      };
      const storage = new ObjectStorageService(assets, client);
      assets.findReadable.mockResolvedValue(record({ status: 'unreferenced' }));
      await storage.deleteObject(ASSET_ID);
      await expect(storage.read(ASSET_ID)).resolves.toMatchObject({
         body: Buffer.from('legacy bytes')
      });
      expect(assets.markUnreferenced).toHaveBeenCalledWith(ASSET_ID);
      expect(urls.map(url => url.split('?')[0])).toEqual([
         `/bon3-test/assets/${ASSET_ID}`
      ]);
   });

   it('rejects invalid, unknown and oversized uploads before storage I/O', async () => {
      const io = jest.fn();
      handler = (req, res) => {
         io(req.method);
         res.end();
      };
      const storage = new ObjectStorageService(assets, client);
      await expect(storage.read('../private')).rejects.toMatchObject({
         code: 'invalid_storage_asset_id'
      });
      expect(assets.findReadable).not.toHaveBeenCalled();
      assets.findReadable.mockResolvedValue(null);
      await expect(storage.read(ASSET_ID)).rejects.toMatchObject({
         code: 'storage_object_not_found'
      });
      await expect(
         storage.uploadFile('widgets/test', {
            ...file,
            buffer: Buffer.alloc(33)
         })
      ).rejects.toMatchObject({ code: 'storage_object_too_large' });
      expect(assets.createUploading).not.toHaveBeenCalled();
      expect(io).not.toHaveBeenCalled();
   });

   it.each([true, false])(
      'bounds reads with or without a declared length (%s)',
      async declared => {
         handler = (_req, res) => {
            if (declared) res.setHeader('content-length', '33');
            else res.setHeader('transfer-encoding', 'chunked');
            res.end(Buffer.alloc(33));
         };
         await expect(client.download('assets/fixture')).rejects.toMatchObject({
            code: 'storage_object_too_large'
         });
      }
   );

   it('bounds the full response lifetime including a stalled response body', async () => {
      client.onModuleDestroy();
      process.env.S3_TIMEOUT_MS = '100';
      client = new S3ObjectClient(createS3Client());
      handler = (_req, res) => {
         res.write('a');
      };
      await expect(client.download('assets/fixture')).rejects.toMatchObject({
         code: 's3_timeout',
         diagnostics: { dependency: 's3' }
      });
   });

   it('maps credential failure without returning private details and marks the pending upload failed', async () => {
      handler = (_req, res) => {
         res.writeHead(403, { 'content-type': 'application/xml' });
         res.end(
            '<Error><Code>AccessDenied</Code><Message>private details</Message></Error>'
         );
      };
      const storage = new ObjectStorageService(assets, client);
      await expect(
         storage.uploadFile('widgets/test', file)
      ).rejects.toMatchObject({
         code: 's3_authentication_failed',
         category: 'bad_gateway',
         cause: undefined
      });
      expect(assets.markFailed).toHaveBeenCalledWith(
         expect.any(String),
         's3_authentication_failed'
      );
   });
});

function record(overrides: Partial<ObjectAssetRecord> = {}): ObjectAssetRecord {
   return {
      assetId: ASSET_ID,
      refId: 'opaque-legacy-ref',
      kind: 'file',
      purpose: 'page-icons/demo/home',
      originalName: file.originalname,
      contentType: file.mimetype,
      sizeBytes: file.buffer.length,
      sha256: createHash('sha256').update(file.buffer).digest('hex'),
      status: 'active',
      upstreamRequestId: 'request-id',
      ...overrides
   };
}
