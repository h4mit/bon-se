import { SKIP_PORTAL_CONTEXT } from '../tokens/skip-portal-context.token';
import { inject } from '@angular/core';
import {
   HttpErrorResponse,
   HttpEvent,
   HttpHandlerFn,
   HttpInterceptorFn,
   HttpRequest
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { RuntimeConfigService } from '../../runtime/services/runtime-config';

/**
 * Keeps browser API traffic behind metabase-control. Static assets and runtime
 * config are deliberately outside this boundary.
 */
export const metabaseControlInterceptor: HttpInterceptorFn = (
   request: HttpRequest<unknown>,
   next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
   if (!isBackendRequest(request.url)) return next(request);
   if (!isAllowedControlUrl(request.url)) {
      return throwError(
         () =>
            new HttpErrorResponse({
               status: 0,
               statusText: 'Direct backend API calls are not allowed',
               url: request.url,
               error: { code: 'direct_backend_call_blocked' }
            })
      );
   }

   const runtime = inject(RuntimeConfigService);
   const channel = runtime.channel();
   const csrfToken = resolveCsrfToken(
      request.method,
      typeof document === 'undefined' ? '' : document.cookie
   );
   const portalName = runtime.config().tenantId;
   const includePortalContext =
      !request.context.get(SKIP_PORTAL_CONTEXT) &&
      !isControlPlaneRequest(request.url);
   return next(
      request.clone({
         withCredentials: true,
         setHeaders: {
            'X-Metabase-Client': 'web',
            'X-Metabase-Channel': channel,
            ...(includePortalContext && portalName
               ? { 'X-Metabase-Portal': portalName }
               : {}),
            'X-Accept-Language': resolveRequestLanguage(
               request.url,
               runtime.config().locale
            ),
            ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {})
         }
      })
   );
};

function isControlPlaneRequest(url: string): boolean {
   let path = url;
   try {
      path = new URL(url, 'https://metabase.invalid').pathname;
   } catch {
      return false;
   }
   return (
      /^\/api\/auth\/control(?:\/|$)/.test(path) ||
      /^\/api\/admin(?:\/|$)/.test(path)
   );
}

export function resolveCsrfToken(
   method: string,
   cookieHeader: string
): string | undefined {
   if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase())) {
      return undefined;
   }
   const entry = cookieHeader
      .split(';')
      .map(value => value.trim())
      .find(value => value.startsWith('mb_csrf='));
   if (!entry) return undefined;
   return decodeURIComponent(entry.slice('mb_csrf='.length));
}

export function resolveRequestLanguage(
   url: string,
   fallback: string
): 'fa' | 'en' {
   const pathLocale = url.match(/(?:^|\/)api\/(fa|en)(?:\/|$)/i)?.[1];
   return (pathLocale ?? fallback).toLowerCase() === 'en' ? 'en' : 'fa';
}

function isBackendRequest(url: string): boolean {
   if (url.startsWith('/api/') || url === '/api') return true;
   try {
      const target = new URL(url);
      return target.protocol === 'http:' || target.protocol === 'https:';
   } catch {
      return false;
   }
}

function isAllowedControlUrl(url: string): boolean {
   if (url.startsWith('/api/') || url === '/api') return true;
   try {
      const target = new URL(url);
      // Control is always reached through this origin (proxied in dev).
      return (
         typeof window !== 'undefined' &&
         target.origin === window.location.origin
      );
   } catch {
      return false;
   }
}
