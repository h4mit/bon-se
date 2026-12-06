import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { runConfig, runUpdater, withNativeFixture } from './native-security.test-helpers.mjs';

for (const portal of ['metabank', 'metati']) {
   for (const mode of [undefined, 'false', 'true']) {
      test(`${portal}: development mode ${mode ?? 'absent'}`, () => {
         const env = { ...process.env, APP_PORTAL: portal };
         delete env.APP_DEVELOPMENT_MODE;
         if (mode !== undefined) {
            env.APP_DEVELOPMENT_MODE = mode;
         }
         const result = runConfig(env);
         assert.equal(result.status, 0, result.stderr);
         const config = JSON.parse(result.stdout);
         assert.equal(config.appName, portal === 'metabank' ? 'Bon3' : 'MetaTi');
         for (const platform of ['android', 'ios']) {
            assert.match(config[platform].versionName, /^\d+\.\d+(?:\.\d+)?$/);
            assert.ok(Number.isSafeInteger(config[platform].versionCode));
            assert.ok(config[platform].versionCode > 0);
         }
         assert.equal(
            config.plugins.NativeSecurity.developmentMode,
            mode === 'true'
         );
         assert.equal(
            config.android.webContentsDebuggingEnabled,
            mode === 'true'
         );
         assert.equal(config.ios.webContentsDebuggingEnabled, mode === 'true');
      });
   }
}

for (const mode of ['', 'TRUE', '1', 'yes']) {
   test(`reject malformed development mode ${JSON.stringify(mode)}`, () => {
      const result = runConfig({ ...process.env, APP_DEVELOPMENT_MODE: mode });
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /APP_DEVELOPMENT_MODE must be true or false/);
   });
}

test('widget storage uses bounded platform-native secure storage', () => {
   const storageContract = readFileSync(
      'libs/meta/widget-contracts/src/lib/constants/storage.ts',
      'utf8'
   );
   const androidMain = readFileSync(
      'android/app/src/main/java/com/metabank/portal/MainActivity.kt',
      'utf8'
   );
   const androidPlugin = readFileSync(
      'android/app/src/main/java/com/metabank/portal/WidgetSecureStoragePlugin.kt',
      'utf8'
   );
   const iosMain = readFileSync('ios/App/App/MainViewController.swift', 'utf8');
   const iosPlugin = readFileSync(
      'ios/App/App/WidgetSecureStoragePlugin.swift',
      'utf8'
   );

   assert.match(androidMain, /registerPlugin\(WidgetSecureStoragePlugin::class\.java\)/);
   assert.match(androidPlugin, /AES\/GCM\/NoPadding/);
   assert.match(androidPlugin, /AndroidKeyStore/);
   assert.match(androidPlugin, /MAX_VALUE_BYTES = 64 \* 1024/);
   assert.doesNotMatch(androidPlugin, /Log\./);

   assert.match(iosMain, /registerPluginInstance\(WidgetSecureStoragePlugin\(\)\)/);
   assert.match(iosPlugin, /kSecClassGenericPassword/);
   assert.match(iosPlugin, /kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly/);
   assert.match(iosPlugin, /maxValueBytes = 64 \* 1024/);
   assert.doesNotMatch(iosPlugin, /print\(/);

   const stateKeys = source =>
      [...source.matchAll(/["']([a-z_]+_state)["']/g)]
         .map(match => match[1])
         .sort();
   assert.deepEqual(stateKeys(androidPlugin), stateKeys(storageContract));
   assert.deepEqual(stateKeys(iosPlugin), stateKeys(storageContract));
});

for (const portal of ['metabank', 'metati']) {
   for (const platform of ['android', 'ios']) {
      test(`${portal}/${platform}: sync versions without touching the other platform`, () => {
         withNativeFixture(portal, dir => {
            const appName = portal === 'metabank' ? 'Bon3' : 'MetaTi';
            const other = platform === 'android' ? 'ios/App/App.xcodeproj/project.pbxproj' : 'android/app/build.gradle';
            const before = readFileSync(join(dir, other), 'utf8');
            for (let pass = 0; pass < 2; pass++) {
               const result = runUpdater(dir, platform);
               assert.equal(result.status, 0, result.stderr);
               assert.equal(readFileSync(join(dir, other), 'utf8'), before);
               if (platform === 'android') {
                  const gradle = readFileSync(join(dir, 'android/app/build.gradle'), 'utf8');
                  assert.match(gradle, /versionCode 42/);
                  assert.match(gradle, /versionName "2.3.4"/);
                  assert.ok(gradle.includes(`applicationId "${portal === 'metabank' ? 'com.fam.metabank' : 'com.metati.portal'}"`));
                  const strings = readFileSync(join(dir, 'android/app/src/main/res/values/strings.xml'), 'utf8');
                  const offlineBrand = portal === 'metabank' ? 'بن سه' : 'متاتی';
                  assert.ok(strings.includes(`<string name="app_name">${appName}</string>`));
                  assert.ok(strings.includes(`<string name="offline_brand">${offlineBrand}</string>`));
               } else {
                  const project = readFileSync(join(dir, 'ios/App/App.xcodeproj/project.pbxproj'), 'utf8');
                  assert.equal([...project.matchAll(/MARKETING_VERSION = 3.4.5;/g)].length, 2);
                  assert.equal([...project.matchAll(/CURRENT_PROJECT_VERSION = 57;/g)].length, 2);
                  assert.ok(project.includes(`PRODUCT_BUNDLE_IDENTIFIER = com.${portal}.portal;`));
                  assert.ok(project.includes(`INFOPLIST_KEY_CFBundleDisplayName = "${appName}";`));
               }
            }
         });
      });
   }
}

for (const platform of ['android', 'ios']) {
   for (const invalid of [{ versionCode: 0 }, { versionCode: 1.5 }, { versionCode: 2100000001 }, { versionName: '1.0; injected' }, { versionName: 'invalid' }]) {
      test(`${platform}: rejects invalid version ${JSON.stringify(invalid)}`, () => {
         withNativeFixture('metabank', dir => {
            const configPath = join(dir, platform === 'android' ? 'android/app/src/main/assets/capacitor.config.json' : 'ios/App/App/capacitor.config.json');
            const config = JSON.parse(readFileSync(configPath, 'utf8'));
            Object.assign(config[platform], invalid);
            writeFileSync(configPath, JSON.stringify(config));
            const nativePath = join(dir, platform === 'android' ? 'android/app/build.gradle' : 'ios/App/App.xcodeproj/project.pbxproj');
            const before = readFileSync(nativePath, 'utf8');
            const result = runUpdater(dir, platform);
            assert.notEqual(result.status, 0);
            assert.match(result.stderr, /versionCode|versionName/);
            assert.equal(readFileSync(nativePath, 'utf8'), before);
         });
      });
   }
}
