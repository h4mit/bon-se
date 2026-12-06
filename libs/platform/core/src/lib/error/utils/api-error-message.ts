import type { LocalizedMessage } from '../types/api-error-message.types';

export function isBusinessErrorBody(body: unknown): boolean {
   const success = recordValue(body, 'success');
   if (success === false) return true;

   const responseCode = recordValue(body, 'responseCode');
   if (typeof responseCode === 'number') return responseCode !== 0;
   return false;
}

export function resolveApiErrorMessage(
   body: unknown,
   locale: 'fa' | 'en'
): string | null {
   const errorDetail = recordValue(body, 'errorDetail');
   return (
      messageValue(recordValue(errorDetail, 'message'), locale) ??
      messageValue(recordValue(body, 'error'), locale) ??
      messageValue(recordValue(body, 'message'), locale)
   );
}

function messageValue(value: unknown, locale: 'fa' | 'en'): string | null {
   if (typeof value === 'string') return value.trim() || null;
   if (!isLocalizedMessage(value)) return null;
   return value[locale].trim() || null;
}

function recordValue(value: unknown, key: string): unknown {
   return value && typeof value === 'object'
      ? (value as Record<string, unknown>)[key]
      : undefined;
}

function isLocalizedMessage(value: unknown): value is LocalizedMessage {
   return (
      !!value &&
      typeof value === 'object' &&
      typeof (value as Record<string, unknown>)['fa'] === 'string' &&
      typeof (value as Record<string, unknown>)['en'] === 'string'
   );
}
