import type { LocalizedMessage } from '../types/success-response-message.types';

const DEFAULT_SUCCESS_MESSAGE: LocalizedMessage = {
   fa: 'عملیات با موفقیت انجام شد.',
   en: 'Operation completed successfully.'
};

export function resolveSuccessMessage(
   body: unknown,
   locale: 'fa' | 'en'
): string {
   const envelopeData = recordValue(body, 'data');
   return (
      messageFrom(envelopeData, locale) ??
      messageFrom(body, locale) ??
      DEFAULT_SUCCESS_MESSAGE[locale]
   );
}

export function isSuccessfulBody(body: unknown): boolean {
   if (isBusinessErrorBody(body)) return false;
   const success = recordValue(body, 'success');
   return typeof success !== 'boolean' || success;
}

function messageFrom(value: unknown, locale: 'fa' | 'en'): string | null {
   const message = recordValue(value, 'message');
   if (typeof message === 'string') return message.trim() || null;
   if (!isLocalizedMessage(message)) return null;
   return message[locale].trim() || null;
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
import { isBusinessErrorBody } from '../error/utils/api-error-message';
