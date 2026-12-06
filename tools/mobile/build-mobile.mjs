import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const skipSync = args.includes('--skip-sync');

if (!skipSync) {
   console.log('=== Step 1: Syncing mobile platforms from portal-shell ===');
   run('node', ['tools/mobile/sync-mobile.mjs']);
}

console.log('\n=== Step 2: Building Android native binaries ===');
try {
   run('node', ['tools/mobile/build-android.mjs', '--skip-sync']);
} catch (err) {
   console.error('Android native build encountered an error:', err.message);
}

if (process.platform === 'darwin') {
   console.log('\n=== Step 3: Building iOS native binaries ===');
   try {
      run('node', ['tools/mobile/build-ios.mjs', '--skip-sync']);
   } catch (err) {
      console.error('iOS native build encountered an error:', err.message);
   }
} else {
   console.log('\nSkipping iOS native compilation (macOS required).');
}

console.log('\nCompleted mobile builds for portal-shell.');

function run(command, args, options = {}) {
   const result = spawnSync(command, args, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
      ...options
   });
   if (result.status !== 0)
      throw new Error(`${command} ${args.join(' ')} failed`);
}
