import {
   HttpContextToken,
   HttpEvent,
   HttpHandlerFn,
   HttpInterceptorFn,
   HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { GlobalLoadingService } from '../services/global-loading.service';

export const SKIP_GLOBAL_LOADING = new HttpContextToken<boolean>(() => false);

export const loadingInterceptor: HttpInterceptorFn = (
   request: HttpRequest<unknown>,
   next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
   if (request.context.get(SKIP_GLOBAL_LOADING)) {
      return next(request);
   }
   const loading = inject(GlobalLoadingService);
   const taskId = loading.begin();
   return next(request).pipe(finalize(() => loading.end(taskId)));
};
