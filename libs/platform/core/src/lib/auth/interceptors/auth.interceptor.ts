import {
   HttpErrorResponse,
   HttpEvent,
   HttpHandlerFn,
   HttpInterceptorFn,
   HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, switchMap, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService, SKIP_AUTH } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (
   req: HttpRequest<unknown>,
   next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
   if (req.context.get(SKIP_AUTH)) {
      return next(req);
   }

   const auth = inject(AuthService);

   return next(withBearer(req, auth.getAccessToken())).pipe(
      catchError(error => {
         if (error instanceof HttpErrorResponse && error.status === 401) {
            return auth.refresh().pipe(
               catchError((refreshError: unknown) => {
                  // Preserve the original unauthorized request when recovery is
                  // rejected; transient upstream/network failures stay distinct.
                  const sessionRejected =
                     refreshError instanceof HttpErrorResponse &&
                     (refreshError.status === 401 ||
                        (refreshError.status === 403 &&
                           isCsrfRejection(refreshError.error)));
                  return throwError(() =>
                     sessionRejected ? error : refreshError
                  );
               }),
               switchMap(newToken => next(withBearer(req, newToken)))
            );
         }
         return throwError(() => error);
      })
   );
};

function withBearer(
   req: HttpRequest<unknown>,
   token: string | null
): HttpRequest<unknown> {
   if (!token) return req;
   return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

function isCsrfRejection(body: unknown): boolean {
   return (
      typeof body === 'object' &&
      body !== null &&
      'code' in body &&
      body.code === 'csrf_invalid'
   );
}
