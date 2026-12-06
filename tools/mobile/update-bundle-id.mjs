import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const androidOnly = process.argv.includes('--android');
const iosOnly = process.argv.includes('--ios');
const androidConfig = 'android/app/src/main/assets/capacitor.config.json';
const iosConfig = 'ios/App/App/capacitor.config.json';
const updates = [];

if (!iosOnly && existsSync(androidConfig)) {
   updates.push(...androidUpdates(readConfig(androidConfig, 'android')));
}
if (!androidOnly && existsSync(iosConfig)) {
   updates.push(iosUpdate(readConfig(iosConfig, 'ios')));
}
for (const [path, content] of updates) {
   writeFileSync(path, content);
}

function androidUpdates({ appId, appName, versionName, versionCode }) {
   const gradle = 'android/app/build.gradle';
   let gradleContent = readFileSync(gradle, 'utf8');
   gradleContent = replaceSetting(
      gradleContent,
      /\bapplicationId\s+"[^"]*"/g,
      `applicationId "${appId}"`
   );
   gradleContent = replaceSetting(
      gradleContent,
      /\bversionCode\s+\d+/g,
      `versionCode ${versionCode}`
   );
   gradleContent = replaceSetting(
      gradleContent,
      /\bversionName\s+"[^"]*"/g,
      `versionName "${versionName}"`
   );

   const strings = 'android/app/src/main/res/values/strings.xml';
   const replacements = {
      app_name: appName,
      title_activity_main: appName,
      offline_brand: appId === 'com.bon3.partner' ? 'همکار بن سه' : 'بن سه',
      package_name: appId,
      custom_url_scheme: appId
   };
   let stringsContent = readFileSync(strings, 'utf8');
   for (const [name, value] of Object.entries(replacements)) {
      const pattern = new RegExp(`<string name="${name}">[^<]*</string>`, 'g');
      stringsContent = replaceSetting(
         stringsContent,
         pattern,
         `<string name="${name}">${value}</string>`
      );
   }
   return [
      [gradle, gradleContent],
      [strings, stringsContent]
   ];
}

function iosUpdate({ appId, appName, versionName, versionCode }) {
   const project = 'ios/App/App.xcodeproj/project.pbxproj';
   const replacements = {
      PRODUCT_BUNDLE_IDENTIFIER: appId,
      INFOPLIST_KEY_CFBundleDisplayName: `"${appName}"`,
      CURRENT_PROJECT_VERSION: versionCode,
      MARKETING_VERSION: versionName
   };
   let content = readFileSync(project, 'utf8');
   for (const [name, value] of Object.entries(replacements)) {
      const pattern = new RegExp(`\\b${name}\\s*=\\s*[^;]+;`, 'g');
      content = replaceSetting(content, pattern, `${name} = ${value};`);
   }
   return [project, content];
}

function readConfig(path, platform) {
   const config = JSON.parse(readFileSync(path, 'utf8'));
   const { appId, appName } = config;
   const valid =
      (appId === 'com.bon3.portal' && appName === 'Bon3') ||
      (appId === 'com.bon3.partner' && appName === 'Bon3 Partner');
   if (!valid) {
      throw new Error(`Invalid Bon3 application ID or name in ${path}.`);
   }
   return { appId, appName, ...readVersion(config, platform) };
}

function readVersion(config, platform) {
   const version = config[platform];
   if (
      !Number.isSafeInteger(version?.versionCode) ||
      version.versionCode < 1 ||
      version.versionCode > 2100000000
   ) {
      throw new Error(
         `${platform}.versionCode must be an integer from 1 to 2100000000 in capacitor.config.ts. Run platform sync after editing it.`
      );
   }
   if (
      typeof version.versionName !== 'string' ||
      !/^\d+\.\d+(?:\.\d+)?$/.test(version.versionName)
   ) {
      throw new Error(
         `${platform}.versionName must use major.minor or major.minor.patch in capacitor.config.ts.`
      );
   }
   return {
      versionName: version.versionName,
      versionCode: version.versionCode
   };
}

function replaceSetting(source, pattern, replacement) {
   if (!pattern.test(source)) {
      throw new Error(`Native setting is missing: ${replacement}`);
   }
   return source.replace(pattern, replacement);
}
