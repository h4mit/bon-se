import { inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import {
   HttpContextToken,
   HttpErrorResponse,
   type HttpInterceptorFn,
   HttpResponse
} from '@angular/common/http';
import { catchError, map, throwError } from 'rxjs';
import { WidgetErrorFeedbackService } from './widget-error-feedback.service';

export const WIDGET_SKIP_ERROR_TOAST = new HttpContextToken<boolean>(
   () => false
);

interface ApiErrorBody {
   success: false;
   message: { fa: string; en: string };
}

/**
 * MetaBase, and anything proxied through Control, always answers a failed
 * request with a real non-2xx HTTP status and the ApiErrorResponse shape
 * above (see the "قرارداد خطا در Swagger" section of
 * docs/auth/authentication-authorization.md) — Control's proxy normalizes
 * both raw upstream formats below into it (see
 * apps/metabase-control/src/app/shared/errors/safe-upstream-error.ts and
 * proxy-business-response.ts).
 *
 * Local dev that hits a team backend directly (bypassing Control's proxy,
 * e.g. a proxy.conf.json target pointed straight at that service) sees the
 * raw, un-normalized upstream body instead — including as a business
 * failure carried by HTTP 200. Both raw shapes are handled here too so the
 * widget's own feedback behaves the same in that setup; no other shape is
 * guessed.
 */
export const widgetApiErrorInterceptor: HttpInterceptorFn = (request, next) => {
   const feedback = inject(WidgetErrorFeedbackService);
   const locale = inject(DOCUMENT).documentElement.lang;
   return next(request).pipe(
      map(event => {
         if (
            !(event instanceof HttpResponse) ||
            !isRawBusinessFailure(event.body)
         )
            return event;
         throw new HttpErrorResponse({
            error: event.body,
            headers: event.headers,
            status: 422,
            statusText: 'Business error',
            url: event.url ?? undefined
         });
      }),
      catchError((error: unknown) => {
         if (
            error instanceof HttpErrorResponse &&
            !request.context.get(WIDGET_SKIP_ERROR_TOAST)
         ) {
            const message = widgetErrorMessage(error, locale);
            if (message) feedback.show(message);
         }
         return throwError(() => error);
      })
   );
};

export function widgetErrorMessage(
   error: HttpErrorResponse,
   locale: string
): string | null {
   const lang = locale.toLowerCase().startsWith('fa') ? 'fa' : 'en';
   if (error.status === 0)
      return lang === 'fa'
         ? 'ارتباط با سرویس برقرار نشد. اتصال شبکه را بررسی کنید.'
         : 'Could not connect to the service. Check your network connection.';
   const body: unknown = error.error;
   if (isApiErrorBody(body)) return body.message[lang];
   return rawUpstreamMessage(body);
}

function record(value: unknown): value is Record<string, unknown> {
   return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
   const body = value as Partial<ApiErrorBody> | null;
   return (
      !!body &&
      typeof body === 'object' &&
      body.success === false &&
      typeof body.message?.fa === 'string' &&
      typeof body.message.en === 'string'
   );
}

function isRawBusinessFailure(body: unknown): boolean {
   if (!record(body)) return false;
   if (body.success === false && typeof body.error === 'string') return true;
   const errorDetail = body.errorDetail;
   return (
      typeof body.responseCode === 'number' &&
      body.responseCode !== 0 &&
      record(errorDetail) &&
      typeof errorDetail.message === 'string'
   );
}

/** Mirrors safeUpstreamError's two recognized raw upstream shapes. */
function rawUpstreamMessage(body: unknown): string | null {
   if (!record(body)) return null;
   const errorDetail = body.errorDetail;
   if (
      typeof body.responseCode === 'number' &&
      record(errorDetail) &&
      typeof errorDetail.message === 'string'
   ) {
      return errorDetail.message;
   }
   if (body.success === false && typeof body.error === 'string') {
      return body.error;
   }
   return null;
}
