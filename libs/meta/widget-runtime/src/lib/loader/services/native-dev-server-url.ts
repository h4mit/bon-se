import type { CapacitorBridge } from '../types/script-loader.service.types';

/**
 * Development only: callers guard it with `ngDevMode`, so production bundles
 * carry neither this code nor the local addresses below. Shipped native apps
 * load the remote `server.url` and never reach these branches.
 */
const ANDROID_EMULATOR_HOST = '10.0.2.2';
const LOCAL_CONTROL_PORT = '4301';

/**
 * A native app running against a local dev server reaches the backend
 * through the emulator host (Android) or localhost (iOS simulator).
 */
export function nativeDevServerUrl(path: string): URL {
   const cap = (window as Window & { Capacitor?: CapacitorBridge }).Capacitor;
   const native = cap?.isNativePlatform?.() ?? false;
   const android = cap?.getPlatform() === 'android';
   const devHost = android ? ANDROID_EMULATOR_HOST : 'localhost';
   const servedLocally =
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === 'localhost';
   const value =
      native && servedLocally && path.startsWith('/api/')
         ? `http://${devHost}:${LOCAL_CONTROL_PORT}${path}`
         : path;
   const url = new URL(value, document.baseURI);
   // Localhost without a port in Capacitor refers to bundled app assets.
   const isLocalHost =
      url.hostname === '127.0.0.1' || url.hostname === 'localhost';
   if (
      native &&
      isLocalHost &&
      (url.port !== '' || url.hostname === '127.0.0.1')
   )
      url.hostname = devHost;
   return url;
}

export function isAndroidEmulatorHost(hostname: string): boolean {
   return hostname === ANDROID_EMULATOR_HOST;
}
