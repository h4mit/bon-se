import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
   flavors,
   runUpdater,
   withNativeFixture
} from './native-security.test-helpers.mjs';

const androidProject = 'android/app/build.gradle';
const iosProject = 'ios/App/App.xcodeproj/project.pbxproj';
const configPaths = {
   android: 'android/app/src/main/assets/capacitor.config.json',
   ios: 'ios/App/App/capacitor.config.json'
};

for (const [portal, { appId, appName, offlineBrand }] of Object.entries(
   flavors
)) {
   for (const platform of ['android', 'ios']) {
      test(`${portal}/${platform}: sync identity and version without touching the other platform`, () => {
         withNativeFixture(portal, dir => {
            const other = platform === 'android' ? iosProject : androidProject;
            const before = readFileSync(join(dir, other), 'utf8');
            for (let pass = 0; pass < 2; pass++) {
               const result = runUpdater(dir, platform);
               assert.equal(result.status, 0, result.stderr);
               assert.equal(readFileSync(join(dir, other), 'utf8'), before);
               if (platform === 'android') {
                  const gradle = readFileSync(
                     join(dir, androidProject),
                     'utf8'
                  );
                  assert.match(gradle, /versionCode 42/);
                  assert.match(gradle, /versionName "2.3.4"/);
                  assert.ok(gradle.includes(`applicationId "${appId}"`));
                  const strings = readFileSync(
                     join(dir, 'android/app/src/main/res/values/strings.xml'),
                     'utf8'
                  );
                  assert.ok(
                     strings.includes(
                        `<string name="app_name">${appName}</string>`
                     )
                  );
                  assert.ok(
                     strings.includes(
                        `<string name="offline_brand">${offlineBrand}</string>`
                     )
                  );
                  assert.ok(
                     strings.includes(
                        `<string name="package_name">${appId}</string>`
                     )
                  );
               } else {
                  const project = readFileSync(join(dir, iosProject), 'utf8');
                  assert.equal(
                     [...project.matchAll(/MARKETING_VERSION = 3.4.5;/g)]
                        .length,
                     2
                  );
                  assert.equal(
                     [...project.matchAll(/CURRENT_PROJECT_VERSION = 57;/g)]
                        .length,
                     2
                  );
                  assert.ok(
                     project.includes(`PRODUCT_BUNDLE_IDENTIFIER = ${appId};`)
                  );
                  assert.ok(
                     project.includes(
                        `INFOPLIST_KEY_CFBundleDisplayName = "${appName}";`
                     )
                  );
               }
            }
         });
      });
   }
}

const invalidVersions = [
   { versionCode: 0 },
   { versionCode: 1.5 },
   { versionCode: 2100000001 },
   { versionName: '1.0; injected' },
   { versionName: 'invalid' }
];

test('rejects mismatched application identity before writing native files', () => {
   withNativeFixture('bon3', dir => {
      const configPath = join(dir, configPaths.android);
      const config = JSON.parse(readFileSync(configPath, 'utf8'));
      config.appId = flavors['bon3-partner'].appId;
      writeFileSync(configPath, JSON.stringify(config));
      const projectPath = join(dir, androidProject);
      const before = readFileSync(projectPath, 'utf8');
      const result = runUpdater(dir, 'android');
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /Invalid Bon3 application ID or name/);
      assert.equal(readFileSync(projectPath, 'utf8'), before);
   });
});

for (const [platform, path] of Object.entries(configPaths)) {
   for (const invalid of invalidVersions) {
      test(`${platform}: rejects invalid version ${JSON.stringify(invalid)}`, () => {
         withNativeFixture('bon3', dir => {
            const configPath = join(dir, path);
            const config = JSON.parse(readFileSync(configPath, 'utf8'));
            Object.assign(config[platform], invalid);
            writeFileSync(configPath, JSON.stringify(config));
            const nativePath = join(
               dir,
               platform === 'android' ? androidProject : iosProject
            );
            const before = readFileSync(nativePath, 'utf8');
            const result = runUpdater(dir, platform);
            assert.notEqual(result.status, 0);
            assert.match(result.stderr, /versionCode|versionName/);
            assert.equal(readFileSync(nativePath, 'utf8'), before);
         });
      });
   }
}
