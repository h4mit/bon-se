import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { flavors, runConfig } from './native-security.test-helpers.mjs';

const serverUrl = 'https://portal.example.test/';
const baseEnv = {
   ...process.env,
   APP_PORTAL: 'bon3',
   APP_SERVER_URL: serverUrl
};
delete baseEnv.APP_DEVELOPMENT_MODE;

for (const [portal, { appId, appName }] of Object.entries(flavors)) {
   for (const mode of [undefined, 'false', 'true']) {
      test(`${portal}: development mode ${mode ?? 'absent'}`, () => {
         const env = { ...baseEnv, APP_PORTAL: portal };
         if (mode !== undefined) {
            env.APP_DEVELOPMENT_MODE = mode;
         }
         const result = runConfig(env);
         assert.equal(result.status, 0, result.stderr);
         const config = JSON.parse(result.stdout);
         assert.equal(config.appId, appId);
         assert.equal(config.appName, appName);
         assert.equal(config.server.url, serverUrl);
         assert.equal(config.server.androidScheme, 'https');
         assert.equal(config.server.cleartext, false);
         assert.equal(config.ios.scheme, 'App');
         for (const platform of ['android', 'ios']) {
            assert.match(config[platform].versionName, /^\d+\.\d+(?:\.\d+)?$/);
            assert.ok(Number.isSafeInteger(config[platform].versionCode));
            assert.ok(config[platform].versionCode > 0);
            assert.equal(
               config[platform].webContentsDebuggingEnabled,
               mode === 'true'
            );
         }
         assert.equal(
            config.plugins.NativeSecurity.developmentMode,
            mode === 'true'
         );
      });
   }
}

for (const mode of ['', 'TRUE', '1', 'yes']) {
   test(`reject malformed development mode ${JSON.stringify(mode)}`, () => {
      const result = runConfig({ ...baseEnv, APP_DEVELOPMENT_MODE: mode });
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /APP_DEVELOPMENT_MODE must be true or false/);
   });
}

for (const [key, values] of Object.entries({
   APP_PORTAL: [undefined, 'unknown', '../portal'],
   APP_SERVER_URL: [
      undefined,
      'portal.example.test',
      'http://portal.example.test',
      'https://u:p@portal.example.test',
      'https://portal.example.test?q=1',
      'https://portal.example.test#fragment'
   ]
})) {
   for (const value of values) {
      test(`reject invalid ${key}: ${value ?? 'absent'}`, () => {
         const env = { ...baseEnv };
         if (value === undefined) {
            delete env[key];
         } else {
            env[key] = value;
         }
         const result = runConfig(env);
         assert.notEqual(result.status, 0);
         assert.ok(result.stderr.includes(key));
      });
   }
}

test('Android transports require TLS and trust system certificate authorities', () => {
   const manifest = readFileSync(
      'android/app/src/main/AndroidManifest.xml',
      'utf8'
   );
   const network = readFileSync(
      'android/app/src/main/res/xml/network_security_config.xml',
      'utf8'
   );
   assert.match(manifest, /usesCleartextTraffic="false"/);
   assert.match(network, /cleartextTrafficPermitted="false"/);
   assert.deepEqual(
      [...network.matchAll(/<certificates src="([^"]+)"/g)].map(
         ([, source]) => source
      ),
      ['system']
   );
});

test('widget storage uses bounded platform-native secure storage', () => {
   const storageContract = readFileSync(
      'libs/platform/widget-contracts/src/lib/constants/storage.ts',
      'utf8'
   );
   const androidSource = 'android/app/src/main/java/com/bon3/portal';
   const androidMain = readFileSync(`${androidSource}/MainActivity.kt`, 'utf8');
   const androidPlugin = readFileSync(
      `${androidSource}/WidgetSecureStoragePlugin.kt`,
      'utf8'
   );
   const iosMain = readFileSync('ios/App/App/MainViewController.swift', 'utf8');
   const iosPlugin = readFileSync(
      'ios/App/App/WidgetSecureStoragePlugin.swift',
      'utf8'
   );

   assert.match(
      androidMain,
      /registerPlugin\(WidgetSecureStoragePlugin::class\.java\)/
   );
   assert.match(androidPlugin, /AES\/GCM\/NoPadding/);
   assert.match(androidPlugin, /AndroidKeyStore/);
   assert.match(androidPlugin, /bon3_widget_storage_v1/);
   assert.match(androidPlugin, /MAX_VALUE_BYTES = 64 \* 1024/);
   assert.doesNotMatch(androidPlugin, /Log\./);

   assert.match(
      iosMain,
      /registerPluginInstance\(WidgetSecureStoragePlugin\(\)\)/
   );
   assert.match(iosPlugin, /kSecClassGenericPassword/);
   assert.match(iosPlugin, /com\.bon3\.widget-storage\.v1/);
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
