import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('a fresh index can recover after a missing route bundle', async t => {
   const root = await mkdtemp(join(tmpdir(), 'bon3-static-cache-'));
   t.after(() => rm(root, { force: true, recursive: true }));
   await mkdir(join(root, 'config'));
   await mkdir(join(root, 'widget-runtime'));
   const files = {
      'index.html': '<html></html>',
      'config/runtime-config.json': '{}',
      'styles.css': 'body {}',
      'main.js': 'export {}',
      'widget-runtime/bon3-angular-3.0.0.js': 'export {}',
      'styles-Abc_1-x9.css': 'body {}'
   };
   await Promise.all(
      Object.entries(files).map(([name, data]) =>
         writeFile(join(root, name), data)
      )
   );
   const script = fileURLToPath(
      new URL('./serve-production.mjs', import.meta.url)
   );
   const child = spawn(process.execPath, [
      script,
      '--root',
      root,
      '--port',
      '0'
   ]);
   const closed = once(child, 'close');
   t.after(async () => {
      child.kill();
      await closed;
   });
   const lines = createInterface({ input: child.stdout });
   const [line] = await once(lines, 'line', {
      signal: AbortSignal.timeout(5000)
   });
   const origin = line.match(/http:\/\/127\.0\.0\.1:\d+/)[0];

   async function expectResponse(path, status, cache) {
      const response = await fetch(origin + path);
      assert.equal(response.status, status);
      assert.match(response.headers.get('cache-control') ?? '', cache);
      return response.text();
   }
   for (const name of [
      '/index.html',
      '/login',
      '/main.js',
      '/styles.css',
      '/widget-runtime/bon3-angular-3.0.0.js'
   ]) {
      await expectResponse(name, 200, /no-cache/);
   }
   await expectResponse('/config/runtime-config.json', 200, /no-store/);
   await expectResponse('/styles-Abc_1-x9.css', 200, /immutable/);
   const asset = 'change-password-QZQM5IP4.js';
   await expectResponse('/' + asset, 404, /no-store/);
   await writeFile(join(root, asset), 'export const page = true;');
   assert.equal(
      await expectResponse('/' + asset, 200, /immutable/),
      'export const page = true;'
   );
});
