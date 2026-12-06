import { HttpErrorResponse } from '@angular/common/http';

/**
 * The control API's stable error code of a failed request: `code` of the
 * error envelope (`{ success: false, code, message: { fa, en } }`), or a
 * legacy plain-string `message`.
 */
export function apiErrorCode(error: unknown): string | undefined {
   if (!(error instanceof HttpErrorResponse)) return undefined;
   const body: unknown = error.error;
   if (!body || typeof body !== 'object') return undefined;
   const { code, message } = body as { code?: unknown; message?: unknown };
   if (typeof code === 'string') return code;
   return typeof message === 'string' ? message : undefined;
}
