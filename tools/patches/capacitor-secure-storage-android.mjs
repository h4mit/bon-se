// capacitor-secure-storage-plugin 0.13.0 still references the legacy default
// ProGuard rules rejected by Android Gradle Plugin 9. Keep the dependency
// compatible until the upstream package ships the optimized rules itself.
//
// The patch is idempotent and fails loudly when the upstream file changes so
// a dependency upgrade cannot silently bypass the compatibility review.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const target = join(
   process.cwd(),
   'node_modules',
   'capacitor-secure-storage-plugin',
   'android',
   'build.gradle'
);

if (!existsSync(target)) process.exit(0);

const original = "getDefaultProguardFile('proguard-android.txt')";
const patched = "getDefaultProguardFile('proguard-android-optimize.txt')";
const source = readFileSync(target, 'utf8');

if (source.includes(patched)) process.exit(0);
if (!source.includes(original)) {
   console.error(
      `capacitor-secure-storage-android: ${target} changed; review the compatibility patch`
   );
   process.exit(1);
}

writeFileSync(target, source.replace(original, patched));
