import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const skipSync = args.includes('--skip-sync');
const xcodeArgs = args.filter((a) => !a.startsWith('--'));

if (!skipSync) {
   run('node', ['tools/mobile/sync-ios.mjs']);
}
assertIosReady();

const hasWorkspace = existsSync(join('ios', 'App', 'App.xcworkspace'));
const defaultXcodeBuildArgs = [
   hasWorkspace ? '-workspace' : '-project',
   hasWorkspace ? join('ios', 'App', 'App.xcworkspace') : join('ios', 'App', 'App.xcodeproj'),
   '-scheme',
   'App',
   '-configuration',
   'Release',
   '-destination',
   'generic/platform=iOS',
   'CODE_SIGN_IDENTITY=',
   'CODE_SIGNING_REQUIRED=NO',
   'CODE_SIGNING_ALLOWED=NO',
   'build'
];

const buildArgs = xcodeArgs.length > 0 ? xcodeArgs : defaultXcodeBuildArgs;
console.log(`Running iOS build with xcodebuild...`);
run('xcodebuild', buildArgs);

function assertIosReady() {
   if (!existsSync('ios')) {
      throw new Error('iOS platform is missing. Run pnpm run ios:add first.');
   }
   if (process.platform !== 'darwin') {
      throw new Error('iOS native binaries can only be compiled on macOS.');
   }
   if (!commandOk('xcodebuild', ['-version'])) {
      throw new Error('Xcode command line tools (xcodebuild) are missing. Install Xcode to compile iOS apps.');
   }
   if (!existsSync(join('ios', 'App', 'App.xcworkspace')) && !existsSync(join('ios', 'App', 'App.xcodeproj'))) {
      throw new Error('iOS Xcode workspace or project is missing.');
   }
}

function commandOk(command, args) {
   return spawnSync(command, args, { stdio: 'ignore' }).status === 0;
}

function run(command, args, options = {}) {
   const result = spawnSync(command, args, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
      ...options
   });
   if (result.status !== 0)
      throw new Error(`${command} ${args.join(' ')} failed`);
}
