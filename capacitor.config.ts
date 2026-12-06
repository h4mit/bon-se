import type { MobileCapacitorConfig } from './tools/mobile/types/mobile-config.types';

const developmentModeValue = process.env.APP_DEVELOPMENT_MODE;
if (
   developmentModeValue !== undefined &&
   !['true', 'false'].includes(developmentModeValue)
) {
   throw new Error('APP_DEVELOPMENT_MODE must be true or false.');
}
const developmentMode = developmentModeValue === 'true';

const portal = process.env.APP_PORTAL || 'metabank';

// Each portal/platform has an independent release version.
const versions = {
   metabank: {
      android: { versionName: '2.0.0', versionCode: 1 },
      ios: { versionName: '1.0', versionCode: 1 }
   },
   metati: {
      android: { versionName: '1.0', versionCode: 1 },
      ios: { versionName: '1.0', versionCode: 1 }
   }
};
const version = versions[portal === 'metati' ? 'metati' : 'metabank'];

let appId = 'com.metabank.portal';
let appName = 'Bon3';
let serverUrl = 'https://app.metabank724.com/';
let iosScheme = 'MetaBank';

if (portal === 'metati') {
   appId = 'com.metati.portal';
   appName = 'MetaTi';
   serverUrl = 'https://ti.metabank724.com/';
   iosScheme = 'MetaTi';
}

const config: MobileCapacitorConfig = {
   appId,
   appName,
   webDir: 'dist/apps/portal-shell/browser',
   server: {
      url: serverUrl,
      androidScheme: 'http',
      cleartext: true
   },
   plugins: {
      NativeSecurity: { developmentMode }
   },
   android: {
      ...version.android,
      webContentsDebuggingEnabled: developmentMode,
      buildOptions: {
         keystorePath: process.env.METABANK_ANDROID_KEYSTORE,
         keystorePassword: process.env.METABANK_ANDROID_KEYSTORE_PASSWORD,
         keystoreAlias: process.env.METABANK_ANDROID_KEY_ALIAS,
         keystoreAliasPassword: process.env.METABANK_ANDROID_KEY_PASSWORD,
         releaseType: 'AAB'
      }
   },
   ios: {
      ...version.ios,
      webContentsDebuggingEnabled: developmentMode,
      scheme: iosScheme
   }
};

export default config;
