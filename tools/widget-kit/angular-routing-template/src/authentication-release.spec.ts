import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
   copyFileSync,
   existsSync,
   mkdirSync,
   mkdtempSync,
   readdirSync,
   readFileSync,
   rmSync,
   writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const locales = { fa: 'fa/index.js', en: 'en/index.js' };
let root: string;

function manifest(name: string, version: string) {
   return {
      schemaVersion: 1,
      widgetId: `${name}-${version}`,
      version,
      kind: 'authentication',
      elementTag: `b3w-${name}`,
      runtime: { id: 'bon3-angular', version: '3.0.0' },
      entry: locales.fa,
      locales
   };
}

function run(script: string, ...args: string[]) {
   return spawnSync(
      process.execPath,
      [join(root, 'scripts', script), ...args],
      {
         cwd: root,
         env: { ...process.env, OBSERVABILITY_SOURCEMAPS: 'false' },
         encoding: 'utf8'
      }
   );
}

describe('authentication releases', () => {
   beforeEach(() => {
      root = mkdtempSync(join(tmpdir(), 'bon3-auth-release-'));
      mkdirSync(join(root, 'scripts'));
      for (const script of ['publish-widget.mjs', 'validate-widget.mjs']) {
         copyFileSync(
            resolve('scripts', script),
            join(root, 'scripts', script)
         );
      }
      for (const [locale, entry] of Object.entries(locales)) {
         mkdirSync(join(root, 'dist', locale), { recursive: true });
         writeFileSync(join(root, 'dist', entry), JSON.stringify(locale));
      }
   });
   afterEach(() => {
      rmSync(root, { recursive: true, force: true });
   });

   it.each([
      ['team-one-login', '0.1.2'],
      ['team-two-login', '2.0.0']
   ])(
      'packs both languages and matching metadata for %s %s',
      (name, version) => {
         const widget = manifest(name, version);
         writeFileSync(
            join(root, 'widget.manifest.json'),
            JSON.stringify(widget)
         );
         writeFileSync(join(root, 'package.json'), JSON.stringify({ version }));
         expect(run('validate-widget.mjs').status).toBe(0);
         expect(run('publish-widget.mjs', 'pack').status).toBe(0);
         const prefix = widget.widgetId;
         const releaseDir = join(root, 'release');
         expect(readdirSync(releaseDir).sort()).toEqual([
            `${prefix}.en.js`,
            `${prefix}.fa.js`,
            `${prefix}.release.json`
         ]);
         const metadata = JSON.parse(
            readFileSync(join(releaseDir, `${prefix}.release.json`), 'utf8')
         );
         expect(metadata).toMatchObject(widget);
         for (const locale of Object.keys(locales)) {
            const file = readFileSync(
               join(releaseDir, `${prefix}.${locale}.js`)
            );
            expect(file.toString()).toBe(JSON.stringify(locale));
            expect(metadata.integrity[locale]).toBe(
               `sha256-${createHash('sha256').update(file).digest('base64')}`
            );
         }
      }
   );

   it.each([
      {},
      { fa: locales.fa },
      { ...locales, ar: locales.fa },
      { ...locales, en: locales.fa }
   ])('rejects incomplete or ambiguous locale mappings %o', entries => {
      const widget = { ...manifest('auth', '1.0.0'), locales: entries };
      writeFileSync(join(root, 'widget.manifest.json'), JSON.stringify(widget));
      const result = run('validate-widget.mjs');
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(
         'Authentication releases require exactly'
      );
   });

   it('refuses to pack a changed bundle with stale integrity', () => {
      const widget = manifest('auth', '1.0.0');
      writeFileSync(join(root, 'widget.manifest.json'), JSON.stringify(widget));
      writeFileSync(
         join(root, 'package.json'),
         JSON.stringify({ version: widget.version })
      );
      expect(run('validate-widget.mjs').status).toBe(0);
      writeFileSync(join(root, 'dist', locales.en), 'changed');
      const result = run('publish-widget.mjs', 'pack');
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain('Built en bundle differs');
      expect(existsSync(join(root, 'release'))).toBe(false);
   });
});
