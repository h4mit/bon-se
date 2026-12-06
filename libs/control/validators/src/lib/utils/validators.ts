import type {
   SupportedLocaleValue,
   OmniChannelValue
} from '../types/validators.types';
export const SUPPORTED_LOCALES = ['fa', 'en'] as const;
export const OMNI_CHANNELS = [
   'web',
   'pwa',
   'android',
   'ios',
   'kiosk',
   'agent',
   'widget'
] as const;
const PORTAL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const SUPPORTED_IMAGE_ASSET_MIME_TYPES = [
   'image/svg+xml',
   'image/png',
   'image/webp',
   'image/jpeg',
   'image/x-icon',
   'image/vnd.microsoft.icon'
] as const;
export const IMAGE_ASSET_FILE_ACCEPT =
   '.svg,.png,.webp,.jpg,.jpeg,.ico,image/svg+xml,image/png,image/webp,image/jpeg,image/x-icon,image/vnd.microsoft.icon';

const IMAGE_ASSET_EXTENSIONS_BY_MIME_TYPE: Readonly<
   Record<string, readonly string[]>
> = {
   'image/svg+xml': ['.svg'],
   'image/png': ['.png'],
   'image/webp': ['.webp'],
   'image/jpeg': ['.jpg', '.jpeg'],
   'image/x-icon': ['.ico'],
   'image/vnd.microsoft.icon': ['.ico']
};

export const AUTH_USERNAME_PATTERN = /^[A-Za-z0-9._@-]+$/;
export const STRONG_PASSWORD_PATTERN =
   /^(?=\S{8,128}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).*$/;

/** A Metapod widget permission key: `widget:<resource>:<scope>`. */
export const WIDGET_PERMISSION_PATTERN =
   /^widget:[\p{L}\p{N}._-]{1,128}:[\p{L}\p{N}._-]{1,64}$/u;

export function normalizePortalName(value: string): string {
   return value.trim().toLowerCase();
}

export function isPortalName(value: unknown): value is string {
   if (typeof value !== 'string') return false;
   const normalized = normalizePortalName(value);
   return (
      normalized.length >= 2 &&
      normalized.length <= 64 &&
      PORTAL_NAME.test(normalized)
   );
}

export function isRecord(value: unknown): value is Record<string, unknown> {
   return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value: unknown): value is string {
   return typeof value === 'string' && value.trim().length > 0;
}

export function isSupportedImageAssetMetadata(
   fileName: unknown,
   mimeType: unknown
): boolean {
   if (typeof fileName !== 'string' || typeof mimeType !== 'string') {
      return false;
   }

   const normalizedMimeType = mimeType.trim().toLowerCase();
   const extensions = IMAGE_ASSET_EXTENSIONS_BY_MIME_TYPE[normalizedMimeType];
   const normalizedFileName = fileName.trim().toLowerCase();
   return (
      extensions !== undefined &&
      extensions.some(extension => normalizedFileName.endsWith(extension))
   );
}

export function isEnglishAuthUsername(value: unknown): value is string {
   return (
      typeof value === 'string' &&
      value.length >= 3 &&
      value.length <= 128 &&
      AUTH_USERNAME_PATTERN.test(value)
   );
}

export function isIranianNationalCode(value: unknown): value is string {
   if (
      typeof value !== 'string' ||
      !/^\d{10}$/.test(value) ||
      /^(\d)\1{9}$/.test(value)
   ) {
      return false;
   }

   const checksum = Number(value[9]);
   const weightedSum = value
      .slice(0, 9)
      .split('')
      .reduce((sum, digit, index) => sum + Number(digit) * (10 - index), 0);
   const remainder = weightedSum % 11;

   return checksum === (remainder < 2 ? remainder : 11 - remainder);
}

export function isStrongPassword(value: unknown): value is string {
   return typeof value === 'string' && STRONG_PASSWORD_PATTERN.test(value);
}

export function isStringArray(value: unknown): value is string[] {
   return Array.isArray(value) && value.every(item => typeof item === 'string');
}

export function isSupportedLocale(
   value: unknown
): value is SupportedLocaleValue {
   return (
      typeof value === 'string' &&
      (SUPPORTED_LOCALES as readonly string[]).includes(value)
   );
}

export function isOmniChannel(value: unknown): value is OmniChannelValue {
   return (
      typeof value === 'string' &&
      (OMNI_CHANNELS as readonly string[]).includes(value)
   );
}

export function isSemanticVersion(value: unknown): value is string {
   return (
      typeof value === 'string' &&
      /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(
         value
      )
   );
}

export function isCustomElementTag(value: unknown): value is string {
   return (
      typeof value === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(value)
   );
}
