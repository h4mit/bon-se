import { existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const skipBuild = process.argv.includes('--skip-build');

if (!skipBuild) {
   console.log('Building portal-shell web application...');
   run('pnpm', ['run', 'build:web']);
}
assertBrowserBuild();

console.log('Syncing Android Capacitor platform...');
if (!existsSync('android')) {
   console.log('Android platform is missing. Adding android platform...');
   run('pnpm', ['exec', 'cap', 'add', 'android']);
} else {
   run('pnpm', ['exec', 'cap', 'sync', 'android']);
}

console.log('Syncing iOS Capacitor platform...');
if (!existsSync('ios')) {
   console.log('iOS platform is missing. Adding ios platform...');
   run('pnpm', ['exec', 'cap', 'add', 'ios']);
} else {
   run('pnpm', ['exec', 'cap', 'sync', 'ios']);
}

console.log('Updating native bundle IDs...');
run('node', ['tools/mobile/update-bundle-id.mjs']);
run('node', ['tools/mobile/configure-biometric.mjs']);
run('node', ['tools/mobile/sync-assets.mjs', '--ios', '--android']);

console.log('\nSuccessfully generated and synced Capacitor Android & iOS outputs from portal-shell.');

function assertBrowserBuild() {
   const browserDir = join('dist', 'apps', 'portal-shell', 'browser');
   const csrIndex = join(browserDir, 'index.csr.html');
   const htmlIndex = join(browserDir, 'index.html');
   if (existsSync(csrIndex) && !existsSync(htmlIndex)) {
      copyFileSync(csrIndex, htmlIndex);
   }
   if (!existsSync(htmlIndex)) {
      throw new Error('portal-shell browser build (index.html) was not created.');
   }
}

function run(command, args) {
   const result = spawnSync(command, args, {
      stdio: 'inherit',
      shell: process.platform === 'win32'
   });
   if (result.status !== 0)
      throw new Error(`${command} ${args.join(' ')} failed`);
}
