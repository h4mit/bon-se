import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { updateGitops, updateImage } from './update-gitops.mjs';

const image = 'registry/meta/metabase-control';

test('updates exact images across documents while preserving quotes, comments and sidecars', () => {
   const input = `containers:\n  - image: "${image}:1.2.3" # app\n  - image: ${image}-sidecar:1.2.3\n---\nimage: '${image}@sha256:abc'\n`;
   assert.equal(updateImage(input, image, '1.2.4'), input.replace(`${image}:1.2.3`, `${image}:1.2.4`).replace(`${image}@sha256:abc`, `${image}:1.2.4`));
});

test('rejects missing images, invalid versions and stale pipelines', () => {
   assert.throws(() => updateImage('image: other:1.0.0', image, '1.0.1'), /missing/);
   assert.throws(() => updateImage(`image: ${image}:1.0.0`, image, 'latest'), /Invalid/);
   assert.throws(() => updateImage(`image: ${image}:1.10.0`, image, '1.9.0'), /newer/);
   assert.equal(updateImage(`image: ${image}:1.2.4`, image, '1.2.4'), `image: ${image}:1.2.4`);
});

test('commits selected releases atomically with file concurrency guards; retry is a no-op', async () => {
   const directory = mkdtempSync(join(tmpdir(), 'metabase-gitops-'));
   try {
      const names = ['metabase-control', 'metabase-portal'];
      for (const name of names) writeFileSync(join(directory, `${name}.json`), JSON.stringify({ image: `registry/meta/${name}`, version: '1.2.4' }));
      const env = { NEXUS_IMAGE_PREFIX: 'registry/meta', GITOPS_TOKEN: 'test', GITOPS_PROJECT: 'devops/applications', GITOPS_BRANCH: 'main', CI_API_V4_URL: 'https://gitlab.example/api/v4' };
      let committed = false;
      let writes = 0;
      const request = async (url, options) => {
         if (options.method === 'POST') {
            writes++;
            const body = JSON.parse(options.body);
            assert.equal(body.actions.length, 2);
            assert.deepEqual(body.actions.map((action) => action.file_path), ['MetaBase-controll/aio.yaml', 'MetaBase-portal/aio.yaml']);
            assert.ok(body.actions.every((action) => action.last_commit_id === 'file-head'));
            committed = true;
            return { ok: true, json: async () => ({ id: 'new-commit' }) };
         }
         const name = url.includes('MetaBase-controll') ? names[0] : names[1];
         return { ok: true, json: async () => ({ encoding: 'base64', last_commit_id: 'file-head', content: Buffer.from(`image: registry/meta/${name}:${committed ? '1.2.4' : '1.2.3'}\n`).toString('base64') }) };
      };
      await updateGitops(env, request, directory);
      await updateGitops(env, request, directory);
      assert.equal(writes, 1);
      await assert.rejects(updateGitops(env, async () => ({ ok: false, status: 403 }), directory), /HTTP 403/);
      await assert.rejects(updateGitops(env, async () => { throw new TypeError('private upstream detail', { cause: { code: 'ENOTFOUND' } }); }, directory), (error) => {
         assert.match(error.message, /ENOTFOUND/);
         assert.doesNotMatch(error.message, /private upstream detail/);
         return true;
      });
      await assert.rejects(updateGitops({ ...env, GITOPS_TOKEN: '' }, request, directory), /GITOPS_TOKEN/);
   } finally {
      rmSync(directory, { recursive: true, force: true });
   }
});

test('checks live connectivity even when the pipeline has no image artifacts', async () => {
   const directory = mkdtempSync(join(tmpdir(), 'metabase-gitops-empty-'));
   const env = { GITOPS_TOKEN: 'test', GITOPS_PROJECT: 'devops/applications', GITOPS_BRANCH: 'main', CI_API_V4_URL: 'https://gitlab.example/api/v4' };
   try {
      let reads = 0;
      await updateGitops(env, async (url, options) => {
         assert.ok(url.endsWith('/branches/main'));
         assert.equal(options.method, 'GET');
         reads++;
         return { ok: true, json: async () => ({ name: 'main' }) };
      }, directory);
      assert.equal(reads, 1);
      await assert.rejects(updateGitops(env, async () => ({ ok: false, status: 401 }), directory), /HTTP 401/);
   } finally {
      rmSync(directory, { recursive: true, force: true });
   }
});
