import type {
   SafeUpstreamError,
   UpstreamValidationIssue
} from './types/safe-upstream-error.types';

export function safeUpstreamError(payload: unknown): SafeUpstreamError {
   const body = record(payload);
   if (!body) return {};
   const errorDetail = record(body['errorDetail']);
   if (
      typeof body['responseCode'] === 'number' &&
      errorDetail &&
      typeof errorDetail['message'] === 'string'
   ) {
      const message = errorDetail['message'];
      const code =
         typeof errorDetail['exceptionCode'] === 'string'
            ? errorDetail['exceptionCode']
            : typeof errorDetail['code'] === 'string'
              ? errorDetail['code']
              : body['responseCode'];
      return { code, message: { fa: message, en: message } };
   }
   if (body['success'] === false && typeof body['error'] === 'string') {
      const message = body['error'];
      return {
         ...(typeof body['code'] === 'number' ? { code: body['code'] } : {}),
         message: { fa: message, en: message },
         ...requestIdOf(body)
      };
   }
   const error = record(body['error']);
   if (body['success'] === false && error) {
      return structuredUpstreamError(body, error);
   }
   return {};
}

/** `{ success: false, error: { code, message: { fa, en }, details? } }` */
function structuredUpstreamError(
   body: Record<string, unknown>,
   error: Record<string, unknown>
): SafeUpstreamError {
   const code = text(error['code']);
   const message = localized(error['message']);
   const validation = Array.isArray(error['details'])
      ? error['details']
           .map(validationIssue)
           .filter(issue => issue !== undefined)
      : [];
   return {
      ...(code === undefined ? {} : { code }),
      ...(message === undefined ? {} : { message }),
      ...(validation.length > 0 ? { validation } : {}),
      ...requestIdOf(body)
   };
}

function validationIssue(value: unknown): UpstreamValidationIssue | undefined {
   const issue = record(value);
   const path = text(issue?.['path']);
   const code = text(issue?.['code']);
   const message = localized(issue?.['message']);
   return path === undefined || code === undefined
      ? undefined
      : { path, code, ...(message === undefined ? {} : { message }) };
}

function localized(value: unknown): SafeUpstreamError['message'] {
   const message = record(value);
   const fa = text(message?.['fa']);
   const en = text(message?.['en']);
   return fa === undefined && en === undefined
      ? undefined
      : { fa: fa ?? en ?? '', en: en ?? fa ?? '' };
}

function requestIdOf(body: Record<string, unknown>): { requestId?: string } {
   return typeof body['requestId'] === 'string'
      ? { requestId: body['requestId'] }
      : {};
}

function text(value: unknown): string | undefined {
   return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function record(value: unknown): Record<string, unknown> | null {
   return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
}
