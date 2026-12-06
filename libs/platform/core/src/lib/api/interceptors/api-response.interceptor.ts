import type {
   LocalizedApiMessage,
   ApiResponseEnvelope
} from '../types/api-response.interceptor.types';
import {
   HttpContextToken,
   HttpErrorResponse,
   HttpEvent,
   HttpHandlerFn,
   HttpInterceptorFn,
   HttpRequest,
   HttpResponse
} from '@angular/common/http';
import { inject } from '@angular/core';
import { map, Observable, tap } from 'rxjs';
import { RuntimeConfigService } from '../../runtime/services/runtime-config';
import { ToastService } from '../../toast/services/toast.service';
import { isBusinessErrorBody } from '../../error/utils/api-error-message';
import {
   isSuccessfulBody,
   resolveSuccessMessage
} from '../../utils/success-response-message';

export const SKIP_SUCCESS_TOAST = new HttpContextToken<boolean>(() => false);
const SUCCESS_TOAST_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const apiResponseInterceptor: HttpInterceptorFn = (
   req: HttpRequest<unknown>,
   next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
   const toast = inject(ToastService);
   const runtime = inject(RuntimeConfigService);
   return next(req).pipe(
      tap(event => {
         if (
            event instanceof HttpResponse &&
            SUCCESS_TOAST_METHODS.has(req.method) &&
            !req.context.get(SKIP_SUCCESS_TOAST) &&
            isSuccessfulBody(event.body)
         ) {
            toast.success(
               resolveSuccessMessage(event.body, runtime.config().locale)
            );
         }
      }),
      map(event => {
         if (event instanceof HttpResponse && isBusinessErrorBody(event.body)) {
            throw new HttpErrorResponse({
               error: event.body,
               headers: event.headers,
               status: event.status,
               statusText: event.statusText,
               url: event.url ?? undefined
            });
         }
         if (
            !(event instanceof HttpResponse) ||
            !isApiResponseEnvelope(event.body)
         ) {
            return event;
         }

         return event.clone({
            body: event.body.success ? (event.body.data ?? null) : event.body
         });
      })
   );
};

function isApiResponseEnvelope(value: unknown): value is ApiResponseEnvelope {
   if (!value || typeof value !== 'object') return false;
   const candidate = value as Record<string, unknown>;
   return (
      typeof candidate['success'] === 'boolean' &&
      typeof candidate['statusCode'] === 'number' &&
      isLocalizedMessage(candidate['message'])
   );
}

function isLocalizedMessage(value: unknown): value is LocalizedApiMessage {
   if (!value || typeof value !== 'object') return false;
   const candidate = value as Record<string, unknown>;
   return (
      typeof candidate['fa'] === 'string' && typeof candidate['en'] === 'string'
   );
}
