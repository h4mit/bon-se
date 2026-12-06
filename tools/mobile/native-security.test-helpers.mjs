import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const flavors = {
   bon3: {
      appId: 'com.bon3.portal',
      appName: 'Bon3',
      offlineBrand: 'بن سه'
   },
   'bon3-partner': {
      appId: 'com.bon3.partner',
      appName: 'Bon3 Partner',
      offlineBrand: 'همکار بن سه'
   }
};

const evaluateConfig = `
import ts from 'typescript';
import { readFileSync } from 'node:fs';
const source = readFileSync('capacitor.config.ts', 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext }
});
const { default: config } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
process.stdout.write(JSON.stringify(config));
`;

export function runConfig(env) {
   return spawnSync(
      process.execPath,
      ['--input-type=module', '--eval', evaluateConfig],
      {
         env,
         encoding: 'utf8'
      }
   );
}

export function runUpdater(dir, platform) {
   return spawnSync(
      process.execPath,
      [resolve('tools/mobile/update-bundle-id.mjs'), `--${platform}`],
      {
         cwd: dir,
         encoding: 'utf8'
      }
   );
}

export function withNativeFixture(portal, check) {
   const dir = mkdtempSync(join(tmpdir(), 'native-version-'));
   try {
      for (const path of [
         'android/app/src/main/assets',
         'android/app/src/main/res/values',
         'ios/App/App',
         'ios/App/App.xcodeproj'
      ]) {
         mkdirSync(join(dir, path), { recursive: true });
      }
      const config = JSON.stringify({
         appId: flavors[portal].appId,
         appName: flavors[portal].appName,
         android: { versionName: '2.3.4', versionCode: 42 },
         ios: { versionName: '3.4.5', versionCode: 57 }
      });
      writeFileSync(
         join(dir, 'android/app/src/main/assets/capacitor.config.json'),
         config
      );
      writeFileSync(join(dir, 'ios/App/App/capacitor.config.json'), config);
      writeFileSync(
         join(dir, 'android/app/build.gradle'),
         'applicationId "old"\nversionCode 1\nversionName "1.0"'
      );
      writeFileSync(
         join(dir, 'android/app/src/main/res/values/strings.xml'),
         [
            'app_name',
            'title_activity_main',
            'offline_brand',
            'package_name',
            'custom_url_scheme'
         ]
            .map(name => `<string name="${name}">old</string>`)
            .join('\n')
      );
      writeFileSync(
         join(dir, 'ios/App/App.xcodeproj/project.pbxproj'),
         'PRODUCT_BUNDLE_IDENTIFIER = old;\nCURRENT_PROJECT_VERSION = 1;\nMARKETING_VERSION = 1.0;\nINFOPLIST_KEY_CFBundleDisplayName = "old";\n'.repeat(
            2
         )
      );
      check(dir);
   } finally {
      rmSync(dir, { recursive: true, force: true });
   }
}
