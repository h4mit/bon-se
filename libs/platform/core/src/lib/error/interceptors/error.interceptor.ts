import {
   HttpContextToken,
   HttpErrorResponse,
   HttpEvent,
   HttpHandlerFn,
   HttpInterceptorFn,
   HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { LocalizationService } from '../../i18n/services/localization.service';
import { ToastService } from '../../toast/services/toast.service';
import { RuntimeConfigService } from '../../runtime/services/runtime-config';
import { resolveApiErrorMessage } from '../utils/api-error-message';

export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

export const errorInterceptor: HttpInterceptorFn = (
   req: HttpRequest<unknown>,
   next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
   if (req.context.get(SKIP_ERROR_TOAST)) {
      return next(req);
   }

   const toast = inject(ToastService);
   const i18n = inject(LocalizationService);
   const runtime = inject(RuntimeConfigService);

   return next(req).pipe(
      catchError((error: unknown) => {
         if (error instanceof HttpErrorResponse) {
            toast.error(mapHttpError(error, i18n, runtime));
         } else if (!(error instanceof HttpErrorResponse)) {
            toast.error(i18n.t('error.unexpected'));
         }
         return throwError(() => error);
      })
   );
};

export function mapHttpError(
   error: HttpErrorResponse,
   i18n: LocalizationService,
   runtime: RuntimeConfigService
): string {
   const serverMessage = resolveApiErrorMessage(
      error.error,
      runtime.config().locale
   );
   if (serverMessage) return serverMessage;

   switch (error.status) {
      case 0:
         return i18n.t('error.http.0');
      case 400:
         return i18n.t('error.http.400');
      case 401:
         return i18n.t('error.http.401');
      case 403:
         return i18n.t('error.http.403');
      case 404:
         return i18n.t('error.http.404');
      case 408:
         return i18n.t('error.http.408');
      case 409:
         return i18n.t('error.http.409');
      case 422:
         return i18n.t('error.http.422');
      case 429:
         return i18n.t('error.http.429');
      case 500:
         return i18n.t('error.http.500');
      case 502:
      case 503:
      case 504:
         return i18n.t('error.http.5xx');
      default:
         return i18n.t('error.http.unknown', { status: error.status });
   }
}
