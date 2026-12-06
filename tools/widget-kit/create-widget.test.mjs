import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
   cpSync,
   existsSync,
   mkdirSync,
   mkdtempSync,
   readFileSync,
   rmSync,
   writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const kit = dirname(fileURLToPath(import.meta.url));
const template = 'angular-routing-template';
const routes = 'projects/widget/src/lib/app.routes.ts';
const lighthouse = 'e2e/lighthouse-routes.json';

function fixture(t) {
   const root = mkdtempSync(join(tmpdir(), 'bon3-widget-generator-'));
   t.after(() => rmSync(root, { recursive: true, force: true }));
   const tools = join(root, 'tools/widget-kit');
   const fork = join(tools, template);
   mkdirSync(join(root, 'docs/widget'), { recursive: true });
   writeFileSync(
      join(root, 'docs/widget/angular-routing-template.md'),
      '# Widget'
   );
   for (const path of [
      'create-widget.mjs',
      ...[
         'package.json',
         'pnpm-lock.yaml',
         'widget.manifest.json',
         routes,
         lighthouse,
         'scripts/init-widget.mjs',
         'scripts/select-starter.mjs',
         'projects/widget/src/lib/pages/auth/auth.routes.ts'
      ].map(file => join(template, file))
   ]) {
      mkdirSync(dirname(join(tools, path)), { recursive: true });
      cpSync(join(kit, path), join(tools, path));
   }
   return { root, tools, fork };
}

for (const kind of ['authentication', 'content']) {
   test(`workspace generator and fork init select the ${kind} starter`, t => {
      const { root, tools, fork } = fixture(t);
      const out = join(root, 'generated');
      for (const file of [
         '.env',
         '.env.local',
         '.env.release',
         'proxy.local.conf.json',
         '.env.local.example'
      ]) {
         writeFileSync(join(fork, file), 'test fixture');
      }
      const args = ['--name', 'checkout', '--version', '2.1.0', '--kind', kind];
      execFileSync(
         process.execPath,
         [join(tools, 'create-widget.mjs'), ...args, '--out', out],
         {
            cwd: root,
            input: ''
         }
      );
      execFileSync(
         process.execPath,
         [join(fork, 'scripts/init-widget.mjs'), ...args],
         {
            cwd: fork,
            input: ''
         }
      );
      for (const dir of [out, fork]) {
         const manifest = JSON.parse(
            readFileSync(join(dir, 'widget.manifest.json'), 'utf8')
         );
         assert.equal(manifest.widgetId, 'checkout-2.1.0');
         assert.equal(manifest.kind, kind);
         const entry = readFileSync(join(dir, routes), 'utf8');
         if (kind === 'authentication') {
            assert.match(entry, /AUTH_ROUTES as APP_ROUTES/);
            assert.ok(
               existsSync(
                  join(dir, 'projects/widget/src/lib/pages/auth/auth.routes.ts')
               )
            );
            assert.match(
               readFileSync(join(dir, lighthouse), 'utf8'),
               /"\/login"/
            );
         } else {
            assert.match(entry, /component: HomeComponent/);
            assert.match(entry, /component: DetailComponent/);
         }
      }
      for (const file of [
         '.env',
         '.env.local',
         '.env.release',
         'proxy.local.conf.json'
      ]) {
         assert.ok(!existsSync(join(out, file)), file);
      }
      assert.ok(existsSync(join(out, '.env.local.example')));
      assert.ok(existsSync(join(out, 'pnpm-lock.yaml')));
      writeFileSync(join(fork, routes), '// Team-owned routing');
      execFileSync(
         process.execPath,
         [join(fork, 'scripts/init-widget.mjs'), ...args],
         { cwd: fork, input: '' }
      );
      assert.equal(
         readFileSync(join(fork, routes), 'utf8'),
         '// Team-owned routing'
      );
   });
}
