import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const skipSync = args.includes('--skip-sync');
const gradleTasks = args.filter((a) => !a.startsWith('--'));

if (!skipSync) {
   run('node', ['tools/mobile/sync-android.mjs']);
}
assertAndroidReady();

const gradle = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
const tasksToRun = gradleTasks.length > 0 ? gradleTasks : ['assembleDebug', 'bundleRelease'];
console.log(`Running Android build with tasks: ${tasksToRun.join(' ')}`);
run(gradle, tasksToRun, { cwd: 'android' });

function assertAndroidReady() {
   if (!existsSync('android'))
      throw new Error(
         'Android platform is missing. Run pnpm run android:add first.'
      );
   if (!process.env.JAVA_HOME && !commandOk('java', ['-version']))
      throw new Error('JDK is missing. Install JDK 17 or newer.');
   if (!process.env.ANDROID_HOME && !process.env.ANDROID_SDK_ROOT)
      throw new Error('Android SDK path is missing.');
   if (!existsSync(join('android', 'gradlew')))
      throw new Error('Android Gradle wrapper is missing.');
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
