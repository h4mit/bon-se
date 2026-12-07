import { it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const entry = fileURLToPath(new URL('./build-mobile.mjs', import.meta.url));

function run(t, args, scripts) {
   const cwd = mkdtempSync(join(tmpdir(), 'bon3-mobile-build-'));
   t.after(() => rmSync(cwd, { force: true, recursive: true }));
   const dir = join(cwd, 'tools/mobile');
   mkdirSync(dir, { recursive: true });
   for (const [file, contents] of Object.entries(scripts)) {
      writeFileSync(join(dir, `${file}.mjs`), contents);
   }
   return spawnSync(process.execPath, [entry, ...args], { cwd, encoding: 'utf8' });
}

it('returns the Android build failure to CI', t => {
   const result = run(t, ['--skip-sync'], {
      'build-android': 'process.exitCode = 7',
      'build-ios': ''
   });
   assert.equal(result.status, 7);
   assert.doesNotMatch(result.stdout, /Completed mobile builds/);
});

it('stops before compilation when sync fails', t => {
   const result = run(t, [], { 'sync-mobile': 'process.exitCode = 6' });
   assert.equal(result.status, 6);
   assert.doesNotMatch(result.stderr, /MODULE_NOT_FOUND/);
});

it('forwards --skip-build after the caller has built the browser assets', t => {
   const result = run(t, ['--skip-build'], {
      'sync-mobile': "if (!process.argv.includes('--skip-build')) process.exitCode = 3",
      'build-android': "if (!process.argv.includes('--skip-sync')) process.exitCode = 4",
      'build-ios': ''
   });
   assert.equal(result.status, 0, result.stderr);
   assert.match(result.stdout, /Completed mobile builds/);
});
