import type { PortalRouteBuilder } from '../types/portal-error-navigation.interceptor.types';
import { Location } from '@angular/common';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import {
   RuntimeConfigService,
   SKIP_AUTH,
   SKIP_ERROR_TOAST
} from '@metabase-workspace/meta/core';
import { catchError, throwError } from 'rxjs';

const AUTH_ROUTES = [
   'intro',
   'login',
   'register',
   'otp',
   'forgot-password'
] as const;

export const portalErrorNavigationInterceptor: HttpInterceptorFn = (
   request,
   next
) => {
   const router = inject(Router);
   const location = inject(Location);
   const runtime = inject(RuntimeConfigService);
   const skipHandledErrorNavigation = request.context.get(SKIP_ERROR_TOAST);

   return next(request).pipe(
      catchError((error: unknown) => {
         if (error instanceof HttpErrorResponse) {
            const redirectUrl = resolvePortalErrorRedirect(
               error.status,
               router.url,
               runtime
            );
            if (redirectUrl && !request.context.get(SKIP_AUTH)) {
               void router.navigateByUrl(redirectUrl, { replaceUrl: true });
            } else if (
               !skipHandledErrorNavigation &&
               shouldNavigateBack(error.status)
            ) {
               location.back();
            }
         }
         return throwError(() => error);
      })
   );
};

export function shouldNavigateBack(status: number): boolean {
   return status === 400 || status === 404 || status === 422;
}

export function resolvePortalErrorRedirect(
   status: number,
   currentUrl: string,
   runtime: PortalRouteBuilder
): string | null {
   const currentPath = normalizePath(currentUrl);
   const authPaths = AUTH_ROUTES.map(route =>
      normalizePath(runtime.portalRoute(route))
   );
   const isAuthPage = authPaths.includes(currentPath);

   if (status === 401) {
      return isAuthPage ? null : runtime.portalRoute('login');
   }

   return null;
}

function normalizePath(url: string): string {
   const path = url.split(/[?#]/, 1)[0] ?? '';
   return path.length > 1 ? path.replace(/\/+$/, '') : path;
}
