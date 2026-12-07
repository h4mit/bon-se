import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(new URL('./android-release.mjs', import.meta.url));

function fixture(t) {
   const cwd = mkdtempSync(join(tmpdir(), 'bon3-release-'));
   t.after(() => rmSync(cwd, { force: true, recursive: true }));
   const dir = join(cwd, 'tools/mobile');
   mkdirSync(dir, { recursive: true });
   writeFileSync(join(cwd, 'qa.keystore'), 'fixture');
   writeFileSync(join(dir, 'sync-android.mjs'), `
      if (process.env.BON3_ANDROID_KEYSTORE_PASSWORD || process.env.BON3_ANDROID_KEY_PASSWORD) process.exit(3);
      if (process.env.APP_DEVELOPMENT_MODE !== 'false' || !process.argv.includes('--skip-build')) process.exit(4);`);
   writeFileSync(join(dir, 'build-android.mjs'), `
      if (process.env.BON3_ANDROID_SIGN_RELEASE !== 'true' || process.env.BON3_ANDROID_KEY_ALIAS !== 'qa') process.exit(5);
      if (!process.argv.includes('assembleRelease') || !process.argv.includes('bundleRelease')) process.exit(6);
      process.exit(Number(process.env.TEST_GRADLE_STATUS) || 0);`);
   const env = {
      ...process.env, APP_DEVELOPMENT_MODE: 'false', BON3_ANDROID_KEYSTORE: 'qa.keystore',
      BON3_ANDROID_KEY_ALIAS: 'qa', BON3_ANDROID_KEYSTORE_PASSWORD: 'fixture-only',
      BON3_ANDROID_KEY_PASSWORD: 'fixture-only'
   };
   return extra => spawnSync(process.execPath, [entry, '--skip-build'], {
      cwd, env: { ...env, ...extra }, encoding: 'utf8'
   });
}

it('builds both signed release artifacts and limits signing inputs to Gradle', t => {
   const result = fixture(t)({});
   assert.equal(result.status, 0, result.stderr);
});

it('fails before sync on missing signing material or a development build', t => {
   const run = fixture(t);
   for (const extra of [{ BON3_ANDROID_KEYSTORE_PASSWORD: '' }, { APP_DEVELOPMENT_MODE: 'true' }]) {
      const result = run(extra);
      assert.equal(result.status, 1);
      assert.doesNotMatch(result.stderr, /fixture-only/);
   }
});

it('propagates a failed Gradle signature or compile', t => {
   assert.equal(fixture(t)({ TEST_GRADLE_STATUS: '7' }).status, 7);
});
