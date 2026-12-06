import type { HttpInterceptorFn } from '@angular/common/http';

/**
 * Local dev only. When `proxy.conf.json` points `/api` straight at a team
 * backend instead of through Control, that backend still expects a bearer
 * token — Control normally attaches the authenticated session itself.
 * main.ts wires this in only behind `import.meta.env.DEV`; it must never
 * reach a production build, so it never touches browser storage and reads
 * the token from a build-time env var instead.
 */
export function createWidgetDevAuthInterceptor(
   token: string
): HttpInterceptorFn {
   return (request, next) => {
      if (
         !request.url.startsWith('/api/') ||
         /^\/api\/auth(?:[/?#]|$)/.test(request.url)
      )
         return next(request);
      return next(
         request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      );
   };
}
