import type { RuntimeConfig } from '../types/runtime-config.types';
import { isSupportedLocale } from '../../i18n/utils/i18n-hub';

/**
 * Loopback stays in production builds (production e2e serves on 127.0.0.1);
 * the emulator and LAN addresses exist only in development builds.
 */
export function isLocalDevelopmentHostname(hostname: string): boolean {
   if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
   return (
      (typeof ngDevMode === 'undefined' || !!ngDevMode) &&
      (hostname === '10.0.2.2' || /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname))
   );
}
export function runtimePathContext(
   pathname: string
): Pick<RuntimeConfig, 'tenantId' | 'locale'> | null {
   const [tenantId, locale] = pathname.split('/').filter(Boolean);
   return tenantId && isSupportedLocale(locale) ? { tenantId, locale } : null;
}
