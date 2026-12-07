import { spawnSync } from 'node:child_process';

function runScript(file, args) {
   const result = spawnSync(process.execPath, [`tools/mobile/${file}.mjs`, ...args], {
      stdio: 'inherit'
   });
   if (result.error) throw result.error;
   return result.status ?? 1;
}

const args = process.argv.slice(2);
const syncStatus = args.includes('--skip-sync')
   ? 0
   : runScript('sync-mobile', args.includes('--skip-build') ? ['--skip-build'] : []);

if (syncStatus !== 0) {
   process.exitCode = syncStatus;
} else {
   const platforms = process.platform === 'darwin' ? ['android', 'ios'] : ['android'];
   for (const platform of platforms) {
      const status = runScript(`build-${platform}`, ['--skip-sync']);
      if (status !== 0) {
         console.error(`${platform} build failed (exit ${status}).`);
         process.exitCode = status;
      }
   }
   if (!process.exitCode) console.log(`Completed mobile builds for ${platforms.join(', ')}.`);
}
