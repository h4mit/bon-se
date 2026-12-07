import { spawnSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';

const signingNames = [
   'BON3_ANDROID_KEYSTORE',
   'BON3_ANDROID_KEYSTORE_PASSWORD',
   'BON3_ANDROID_KEY_ALIAS',
   'BON3_ANDROID_KEY_PASSWORD'
];

function run(file, args, env) {
   const result = spawnSync(process.execPath, [file, ...args], { env, stdio: 'inherit' });
   if (result.error) throw result.error;
   if (result.status !== 0) process.exit(result.status ?? 1);
}

function release() {
   const args = process.argv.slice(2);
   if (args.some(arg => arg !== '--skip-build')) {
      throw new Error('Usage: pnpm run android:release [--skip-build]');
   }
   if (process.env.APP_DEVELOPMENT_MODE && process.env.APP_DEVELOPMENT_MODE !== 'false') {
      throw new Error('Android releases require APP_DEVELOPMENT_MODE=false.');
   }
   for (const name of signingNames) {
      if (!process.env[name]) throw new Error(`Missing release environment variable: ${name}`);
   }
   const keystore = resolve(process.env.BON3_ANDROID_KEYSTORE);
   if (!statSync(keystore, { throwIfNoEntry: false })?.isFile()) {
      throw new Error('BON3_ANDROID_KEYSTORE must point to a signing file.');
   }
   const env = { ...process.env, APP_DEVELOPMENT_MODE: 'false' };
   const syncEnv = { ...env };
   for (const name of signingNames) delete syncEnv[name];
   run('tools/mobile/sync-android.mjs', args, syncEnv);
   run('tools/mobile/build-android.mjs', ['--skip-sync', 'assembleRelease', 'bundleRelease'], {
      ...env, BON3_ANDROID_KEYSTORE: keystore, BON3_ANDROID_SIGN_RELEASE: 'true'
   });
}

try {
   release();
} catch (error) {
   console.error(error.message);
   process.exitCode = 1;
}
