import {
   HttpEvent,
   HttpHandlerFn,
   HttpInterceptorFn,
   HttpRequest
} from '@angular/common/http';
import { Observable } from 'rxjs';
import { browserId } from '../../browser/utils/browser-id';

export const requestIdInterceptor: HttpInterceptorFn = (
   req: HttpRequest<unknown>,
   next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
   return next(req.clone({ setHeaders: { 'X-Request-ID': browserId() } }));
};
