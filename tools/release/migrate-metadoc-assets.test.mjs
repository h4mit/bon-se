import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const script = fileURLToPath(
   new URL('./migrate-metadoc-assets.mjs', import.meta.url)
);

test('migration copies and verifies both namespaces and refuses to overwrite conflicting bytes', async t => {
   const dir = await mkdtemp(join(tmpdir(), 'bon3-object-manifest-'));
   t.after(() => rm(dir, { recursive: true, force: true }));
   const manifest = join(dir, 'input.jsonl');
   const bytes = Buffer.from('legacy fixture');
   const common = {
      kind: 'file',
      contentType: 'text/plain',
      sizeBytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex')
   };
   const assetId = '7f7a9b4c-940b-4de2-9ae2-1acc17e4a778';
   const publicRow = { ...common, version: 'v2', refId: 'public-ref' };
   await writeFile(
      manifest,
      [
         { ...common, assetId, status: 'unreferenced', refId: 'original-ref' },
         publicRow
      ]
         .map(row => JSON.stringify(row))
         .join('\n')
   );
   const copied = new Map();
   const sourceRequests = [];
   let writes = 0;
   const server = createServer((req, res) => {
      const path = req.url.split('?')[0];
      if (path.startsWith('/source/')) {
         sourceRequests.push(path);
         res.end(bytes);
      } else if (req.method === 'PUT') {
         assert.equal(req.headers['if-none-match'], '*');
         assert.match(req.headers.authorization, /^AWS4-HMAC-SHA256/);
         const chunks = [];
         req.on('data', chunk => chunks.push(chunk));
         req.on('end', () => {
            writes++;
            copied.set(path, Buffer.concat(chunks));
            res.end();
         });
      } else if (copied.has(path)) {
         res.end(copied.get(path));
      } else {
         res.writeHead(404, { 'content-type': 'application/xml' });
         res.end('<Error><Code>NoSuchKey</Code></Error>');
      }
   });
   server.listen(0, '127.0.0.1');
   await once(server, 'listening');
   t.after(() => server.close());
   const endpoint = `http://127.0.0.1:${server.address().port}`;
   const env = {
      ...process.env,
      S3_ENDPOINT: endpoint,
      S3_REGION: 'us-east-1',
      S3_BUCKET: 'assets-test',
      S3_ACCESS_KEY_ID: 'test',
      S3_SECRET_ACCESS_KEY: 'test-secret',
      S3_TIMEOUT_MS: '3000',
      S3_MAX_READ_BYTES: '64'
   };
   const run = mode =>
      execute(process.execPath, [script, mode, manifest], {
         env:
            mode === '--copy'
               ? {
                    ...env,
                    METADOC_BASE_URL: endpoint,
                    METADOC_API_PREFIX: '/source/v1'
                 }
               : env
      });
   await assert.rejects(run('--verify'), /entry 1/);
   assert.match((await run('--copy')).stdout, /Verified 2 objects, copied 2/);
   assert.deepEqual(sourceRequests, [
      '/source/v1/files/download/original-ref',
      '/source/v2/files/download/public-ref'
   ]);
   assert.deepEqual(
      [...copied.keys()],
      [
         `/assets-test/assets/${assetId}`,
         '/assets-test/public/v2/files/public-ref'
      ]
   );
   await run('--verify');
   assert.match((await run('--copy')).stdout, /Verified 2 objects, copied 0/);
   copied.set(`/assets-test/assets/${assetId}`, Buffer.from('different'));
   await assert.rejects(run('--copy'), /entry 1/);
   assert.equal(writes, 2);
   assert.equal(sourceRequests.length, 2);
});
