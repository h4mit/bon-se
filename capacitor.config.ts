import type { MobileCapacitorConfig } from './tools/mobile/types/mobile-config.types';

const developmentModeValue = process.env.APP_DEVELOPMENT_MODE;
if (
   developmentModeValue !== undefined &&
   !['true', 'false'].includes(developmentModeValue)
) {
   throw new Error('APP_DEVELOPMENT_MODE must be true or false.');
}
const developmentMode = developmentModeValue === 'true';

const portal = process.env.APP_PORTAL;
if (portal !== 'bon3' && portal !== 'bon3-partner') {
   throw new Error('APP_PORTAL must be bon3 or bon3-partner.');
}

const versions = {
   bon3: {
      android: { versionName: '2.0.0', versionCode: 1 },
      ios: { versionName: '1.0', versionCode: 1 }
   },
   'bon3-partner': {
      android: { versionName: '1.0', versionCode: 1 },
      ios: { versionName: '1.0', versionCode: 1 }
   }
};
const version = versions[portal];
const partner = portal === 'bon3-partner';

const config: MobileCapacitorConfig = {
   appId: partner ? 'com.bon3.partner' : 'com.bon3.portal',
   appName: partner ? 'Bon3 Partner' : 'Bon3',
   webDir: 'dist/apps/portal-shell/browser',
   server: {
      url: configuredServerUrl(),
      androidScheme: 'https',
      cleartext: false
   },
   plugins: {
      NativeSecurity: { developmentMode }
   },
   android: {
      ...version.android,
      webContentsDebuggingEnabled: developmentMode,
      buildOptions: {
         keystorePath: process.env.BON3_ANDROID_KEYSTORE,
         keystorePassword: process.env.BON3_ANDROID_KEYSTORE_PASSWORD,
         keystoreAlias: process.env.BON3_ANDROID_KEY_ALIAS,
         keystoreAliasPassword: process.env.BON3_ANDROID_KEY_PASSWORD,
         releaseType: 'AAB'
      }
   },
   ios: {
      ...version.ios,
      webContentsDebuggingEnabled: developmentMode,
      scheme: 'App'
   }
};

export default config;

function configuredServerUrl(): string {
   const value = process.env.APP_SERVER_URL?.trim();
   if (!value) {
      throw new Error('APP_SERVER_URL is required.');
   }
   const url = URL.parse(value);
   if (
      url?.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
   ) {
      throw new Error(
         'APP_SERVER_URL must be an absolute HTTPS URL without credentials, query, or fragment.'
      );
   }
   return url.href;
}
