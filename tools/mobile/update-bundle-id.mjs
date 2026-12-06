import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

function updateBundleId() {
  console.log('Updating native bundle IDs dynamically...');
  const androidOnly = process.argv.includes('--android');
  const iosOnly = process.argv.includes('--ios');
  
  // 1. Android
  const androidConfigPath = join('android', 'app', 'src', 'main', 'assets', 'capacitor.config.json');
  if (!iosOnly && existsSync(androidConfigPath)) {
    const androidConfig = JSON.parse(readFileSync(androidConfigPath, 'utf8'));
    const version = readVersion(androidConfig, 'android');
    // MetaBank uses a distinct Android package; keep the shared iOS ID unchanged.
    const appId = androidConfig.appId === 'com.metabank.portal'
      ? 'com.fam.metabank'
      : androidConfig.appId;
    
    if (appId) {
      const gradlePath = join('android', 'app', 'build.gradle');
      if (existsSync(gradlePath)) {
        let gradleContent = readFileSync(gradlePath, 'utf8');
        gradleContent = gradleContent.replace(/applicationId\s+".*"/, `applicationId "${appId}"`);
        gradleContent = replaceVersion(gradleContent, /\bversionCode\s+\d+/g, `versionCode ${version.versionCode}`);
        gradleContent = replaceVersion(gradleContent, /\bversionName\s+"[^"]*"/g, `versionName "${version.versionName}"`);
        writeFileSync(gradlePath, gradleContent);
        console.log(`Updated Android applicationId to ${appId}`);
      }
    }
    
    const appName = androidConfig.appName;
    if (appName) {
      const stringsPath = join('android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
      if (existsSync(stringsPath)) {
        let stringsContent = readFileSync(stringsPath, 'utf8');
        stringsContent = stringsContent.replace(/<string name="app_name">.*<\/string>/, `<string name="app_name">${appName}</string>`);
        stringsContent = stringsContent.replace(/<string name="title_activity_main">.*<\/string>/, `<string name="title_activity_main">${appName}</string>`);
        const nativeBrand = { Bon3: 'بن سه', MetaTi: 'متاتی' }[appName] ?? appName;
        stringsContent = stringsContent.replace(/<string name="offline_brand">.*<\/string>/, `<string name="offline_brand">${nativeBrand}</string>`);
        if (appId) {
          stringsContent = stringsContent.replace(/<string name="package_name">.*<\/string>/, `<string name="package_name">${appId}</string>`);
          stringsContent = stringsContent.replace(/<string name="custom_url_scheme">.*<\/string>/, `<string name="custom_url_scheme">${appId}</string>`);
        }
        writeFileSync(stringsPath, stringsContent);
        console.log(`Updated Android app name to ${appName}`);
      }
    }
  }

  // 2. iOS
  const iosConfigPath = join('ios', 'App', 'App', 'capacitor.config.json');
  if (!androidOnly && existsSync(iosConfigPath)) {
    const iosConfig = JSON.parse(readFileSync(iosConfigPath, 'utf8'));
    const version = readVersion(iosConfig, 'ios');
    const appId = iosConfig.appId;
    const appName = iosConfig.appName;
    
    if (appId || appName) {
      const pbxprojPath = join('ios', 'App', 'App.xcodeproj', 'project.pbxproj');
      if (existsSync(pbxprojPath)) {
        let pbxprojContent = readFileSync(pbxprojPath, 'utf8');
        pbxprojContent = replaceVersion(pbxprojContent, /\bCURRENT_PROJECT_VERSION\s*=\s*[^;]+;/g, `CURRENT_PROJECT_VERSION = ${version.versionCode};`);
        pbxprojContent = replaceVersion(pbxprojContent, /\bMARKETING_VERSION\s*=\s*[^;]+;/g, `MARKETING_VERSION = ${version.versionName};`);
        
        if (appId) {
          pbxprojContent = pbxprojContent.replace(/PRODUCT_BUNDLE_IDENTIFIER\s*=\s*[^;]+;/g, `PRODUCT_BUNDLE_IDENTIFIER = ${appId};`);
          console.log(`Updated iOS PRODUCT_BUNDLE_IDENTIFIER to ${appId}`);
        }
        
        if (appName) {
          pbxprojContent = pbxprojContent.replace(/INFOPLIST_KEY_CFBundleDisplayName\s*=\s*[^;]+;/g, `INFOPLIST_KEY_CFBundleDisplayName = "${appName}";`);
          console.log(`Updated iOS INFOPLIST_KEY_CFBundleDisplayName to ${appName}`);
        }
        
        writeFileSync(pbxprojPath, pbxprojContent);
      }
    }
  }
}

function readVersion(config, platform) {
  const version = config[platform];
  if (!Number.isSafeInteger(version?.versionCode) || version.versionCode < 1 || version.versionCode > 2100000000) {
    throw new Error(`${platform}.versionCode must be an integer from 1 to 2100000000 in capacitor.config.ts. Run platform sync after editing it.`);
  }
  if (typeof version.versionName !== 'string' || !/^\d+\.\d+(?:\.\d+)?$/.test(version.versionName)) {
    throw new Error(`${platform}.versionName must use major.minor or major.minor.patch in capacitor.config.ts.`);
  }
  return version;
}

function replaceVersion(source, pattern, replacement) {
  if (!pattern.test(source)) {
    throw new Error(`Native version setting is missing: ${replacement}`);
  }
  pattern.lastIndex = 0;
  return source.replace(pattern, replacement);
}

updateBundleId();
