import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const iosInfoPath = 'ios/App/App/Info.plist';
const androidManifestPath = 'android/app/src/main/AndroidManifest.xml';

const iosOnly = process.argv.includes('--ios');
const androidOnly = process.argv.includes('--android');

if (iosOnly && androidOnly) {
   throw new Error('Use either --ios or --android, not both.');
}

if (!androidOnly) configureIos();
if (!iosOnly) configureAndroid();

function configureIos() {
   assertExists(iosInfoPath);
   const description =
      'برای ورود امن با تشخیص چهره، اجازهٔ استفاده از Face ID لازم است.';
   const source = readFileSync(iosInfoPath, 'utf8');
   const usageDescription =
      /(<key>NSFaceIDUsageDescription<\/key>\s*<string>)[^<]*(<\/string>)/;
   if (usageDescription.test(source)) {
      writeFileSync(
         iosInfoPath,
         source.replace(usageDescription, `$1${description}$2`)
      );
   } else {
      const closingDict = source.lastIndexOf('</dict>');
      if (closingDict < 0) throw new Error(`Invalid plist: ${iosInfoPath}`);
      const updated = `${source.slice(0, closingDict)}\t<key>NSFaceIDUsageDescription</key>\n\t<string>${description}</string>\n${source.slice(closingDict)}`;
      writeFileSync(iosInfoPath, updated);
   }
}

function configureAndroid() {
   assertExists(androidManifestPath);
   const permission = 'android.permission.USE_BIOMETRIC';
   const source = readFileSync(androidManifestPath, 'utf8');
   if (!source.includes(permission)) {
      const updated = source.replace(
         /^([ \t]*)<application/m,
         `$1<uses-permission android:name="${permission}" />\n\n$1<application`
      );
      if (updated === source) {
         throw new Error(`Invalid Android manifest: ${androidManifestPath}`);
      }
      writeFileSync(androidManifestPath, updated);
   }
}

function assertExists(path) {
   if (!existsSync(path)) {
      throw new Error(`Native file is missing after Capacitor sync: ${path}`);
   }
}
