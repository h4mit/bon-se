import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import {
   copyFileSync,
   mkdirSync,
   mkdtempSync,
   readFileSync,
   rmSync,
   writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

const hook = JSON.parse(readFileSync('package.json', 'utf8')).scripts[
   'capacitor:copy:after'
];

for (const path of ['/', '/bon3/fa/dashboard', '/%D8%A8/']) {
   test(`Android bridge origin preserves entry path ${path}`, t => {
      const cwd = mkdtempSync(join(tmpdir(), 'bon3-origin-'));
      t.after(() => rmSync(cwd, { force: true, recursive: true }));
      const file = join(
         cwd,
         'android/app/src/main/assets/capacitor.config.json'
      );
      mkdirSync(dirname(file), { recursive: true });
      const origin = 'https://portal.example.test:44443';
      const config = { server: { url: origin + path, cleartext: false } };
      writeFileSync(file, JSON.stringify(config));
      const source = 'tools/mobile/configure-android-origin.mjs';
      mkdirSync(dirname(join(cwd, source)), { recursive: true });
      copyFileSync(source, join(cwd, source));
      const run = platform =>
         execSync(hook, {
            cwd: dirname(file),
            env: {
               ...process.env,
               CAPACITOR_ROOT_DIR: cwd,
               CAPACITOR_PLATFORM_NAME: platform
            }
         });
      run('ios');
      assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), config);
      run('android');
      run('android');
      assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')).server, {
         url: origin,
         appStartPath: path,
         cleartext: false
      });
   });
}
