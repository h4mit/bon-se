import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { addAbortSignal } from 'node:stream';
import {
   GetObjectCommand,
   PutObjectCommand,
   S3Client
} from '@aws-sdk/client-s3';

const UUID =
   /^[a-f\d]{8}-[a-f\d]{4}-[1-8][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const SEGMENT = /^[a-z\d][a-z\d._-]{0,127}$/i;

function required(key) {
   const value = process.env[key]?.trim();
   if (!value) throw new Error(`Set ${key}`);
   return value;
}

function positiveInteger(key) {
   const value = Number(required(key));
   if (!Number.isSafeInteger(value) || value < 1)
      throw new Error(`Invalid ${key}`);
   return value;
}

function target(row, maxBytes) {
   const resource = { image: 'images', file: 'files' }[row.kind];
   if (
      !['images', 'files'].includes(resource) ||
      typeof row.refId !== 'string' ||
      !row.refId ||
      row.refId.length > 512 ||
      ['.', '..'].includes(row.refId) ||
      !/^[a-f0-9]{64}$/.test(row.sha256) ||
      !Number.isSafeInteger(row.sizeBytes) ||
      row.sizeBytes < 1 ||
      row.sizeBytes > maxBytes ||
      typeof row.contentType !== 'string' ||
      !/^[a-z\d][a-z\d!#$&^_.+-]*\/[a-z\d][a-z\d!#$&^_.+-]*$/i.test(
         row.contentType
      )
   ) {
      throw new Error('Invalid manifest entry');
   }
   if ('assetId' in row) {
      if (
         !UUID.test(row.assetId) ||
         !['active', 'unreferenced'].includes(row.status)
      ) {
         throw new Error('Expected a readable MongoDB asset with a UUID');
      }
      return {
         key: `assets/${row.assetId}`,
         source: `${resource}/download/${encodeURIComponent(row.refId)}`
      };
   }
   if (
      !SEGMENT.test(row.refId) ||
      typeof row.version !== 'string' ||
      !SEGMENT.test(row.version)
   ) {
      throw new Error('Invalid public media identifier');
   }
   return {
      key: `public/${row.version}/${resource}/${row.refId}`,
      source: `../${row.version}/${resource}/download/${row.refId}`
   };
}

async function verifiedBytes(body, row) {
   if (!body) throw new Error('Missing response body');
   let size = 0;
   const chunks = [];
   const hash = createHash('sha256');
   for await (const chunk of body) {
      size += chunk.byteLength;
      if (size > row.sizeBytes) throw new Error('Object exceeds manifest size');
      chunks.push(chunk);
      hash.update(chunk);
   }
   if (size !== row.sizeBytes || hash.digest('hex') !== row.sha256) {
      throw new Error('Object differs from manifest size or SHA-256');
   }
   return Buffer.concat(chunks, size);
}

async function migrate() {
   const [mode, manifest] = process.argv.slice(2);
   if (
      !['--copy', '--verify'].includes(mode) ||
      !manifest ||
      process.argv.length !== 4
   ) {
      throw new Error(
         'Usage: node tools/release/migrate-metadoc-assets.mjs --copy|--verify manifest.jsonl'
      );
   }
   const bucket = required('S3_BUCKET');
   const timeout = positiveInteger('S3_TIMEOUT_MS');
   const limit = positiveInteger('S3_MAX_READ_BYTES');
   const source =
      mode === '--copy'
         ? new URL(
              required('METADOC_API_PREFIX').replace(/\/+$/, '') + '/',
              required('METADOC_BASE_URL')
           )
         : undefined;
   const client = new S3Client({
      endpoint: required('S3_ENDPOINT'),
      region: required('S3_REGION'),
      forcePathStyle: true,
      maxAttempts: 1,
      credentials: {
         accessKeyId: required('S3_ACCESS_KEY_ID'),
         secretAccessKey: required('S3_SECRET_ACCESS_KEY')
      }
   });
   async function existsAndMatches(key, row) {
      const signal = AbortSignal.timeout(timeout);
      try {
         const result = await client.send(
            new GetObjectCommand({ Bucket: bucket, Key: key }),
            { abortSignal: signal }
         );
         await verifiedBytes(addAbortSignal(signal, result.Body), row);
         return true;
      } catch (error) {
         if (error.name === 'NoSuchKey' || error.name === 'NotFound')
            return false;
         throw error;
      }
   }
   const input = createReadStream(manifest);
   const rows = createInterface({ input, crlfDelay: Infinity });
   let number = 0;
   let copied = 0;
   try {
      for await (const line of rows) {
         if (!line.trim()) continue;
         number++;
         const row = JSON.parse(line);
         const object = target(row, limit);
         if (await existsAndMatches(object.key, row)) continue;
         if (!source) throw new Error('Missing destination object');
         if (row.refId === object.key)
            throw new Error('Source row already belongs to S3');
         const response = await fetch(new URL(object.source, source), {
            redirect: 'error',
            signal: AbortSignal.timeout(timeout)
         });
         if (!response.ok) {
            await response.body?.cancel();
            throw new Error('Source download failed');
         }
         const bytes = await verifiedBytes(response.body, row);
         try {
            await client.send(
               new PutObjectCommand({
                  Bucket: bucket,
                  Key: object.key,
                  Body: bytes,
                  ContentType: row.contentType,
                  IfNoneMatch: '*',
                  ChecksumSHA256: Buffer.from(row.sha256, 'hex').toString(
                     'base64'
                  )
               }),
               { abortSignal: AbortSignal.timeout(timeout) }
            );
            copied++;
         } catch (error) {
            if (error.$metadata?.httpStatusCode !== 412) throw error;
         }
         if (!(await existsAndMatches(object.key, row)))
            throw new Error('Missing destination after copy');
      }
      console.log(`Verified ${number} objects, copied ${copied}.`);
   } catch {
      // SDK/HTTP errors can contain private bucket names, object keys and URLs.
      throw new Error(
         `Migration stopped at entry ${number}. Check the manifest, source, destination, permissions, size and SHA-256.`
      );
   } finally {
      rows.close();
      input.destroy();
      client.destroy();
   }
}

migrate().catch(error => {
   console.error(error.message);
   process.exitCode = 1;
});
