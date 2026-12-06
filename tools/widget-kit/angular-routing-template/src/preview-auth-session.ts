import {
   type HttpClient,
   HttpContext,
   HttpErrorResponse
} from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
   WIDGET_AUTH_SESSION_ACTIONS,
   WIDGET_SKIP_ERROR_TOAST,
   type WidgetAuthSessionResponse
} from '@widget-template/library';

export type PreviewAuthSession = (
   action: string,
   payload?: Record<string, unknown>
) => Promise<WidgetAuthSessionResponse> | undefined;

/** Standalone dev host. The Vite proxy sends auth requests to the team's Bon3 BFF. */
export function createPreviewAuthSession(
   http: HttpClient,
   element: HTMLElement,
   portalName: string
): PreviewAuthSession {
   let current: { csrf: string; token: string } | undefined;
   const csrfCookie = () =>
      /(?:^|;\s*)b3_csrf=([^;]+)/.exec(element.ownerDocument.cookie)?.[1];
   const headers = { 'X-Bon3-Portal': portalName };
   const context = new HttpContext().set(WIDGET_SKIP_ERROR_TOAST, true);

   function assertMounted(): void {
      if (!element.isConnected) throw new Error('widget_host_unmounted');
   }

   async function execute(
      action: string,
      payload?: Record<string, unknown>
   ): Promise<WidgetAuthSessionResponse> {
      assertMounted();
      if (payload !== undefined)
         throw new Error('auth_session_payload_invalid');
      const csrf = csrfCookie();
      const profile = csrf
         ? await firstValueFrom(
              http.get<{ data?: { portalName: string; phone: string } }>(
                 '/api/auth/portal/me',
                 { headers, context, withCredentials: true, timeout: 10_000 }
              )
           ).catch((error: unknown) => {
              if (
                 action === WIDGET_AUTH_SESSION_ACTIONS.signOut &&
                 !(error instanceof HttpErrorResponse && error.status === 401)
              )
                 throw error;
              return undefined;
           })
         : undefined;
      assertMounted();
      if (
         !csrf ||
         csrf !== csrfCookie() ||
         profile?.data?.portalName !== portalName.toLowerCase() ||
         !profile.data.phone
      ) {
         current = undefined;
         return { token: null };
      }
      if (action === WIDGET_AUTH_SESSION_ACTIONS.signOut) {
         await firstValueFrom(
            http.post(
               '/api/auth/portal/logout',
               {},
               {
                  headers: {
                     ...headers,
                     'X-CSRF-Token': decodeURIComponent(csrf)
                  },
                  context,
                  withCredentials: true,
                  timeout: 10_000
               }
            )
         );
         current = undefined;
      } else if (
         current?.csrf !== csrf ||
         action === WIDGET_AUTH_SESSION_ACTIONS.rotate
      ) {
         const bytes = crypto.getRandomValues(new Uint8Array(16));
         const hex = Array.from(bytes, byte =>
            byte.toString(16).padStart(2, '0')
         ).join('');
         current = { csrf, token: `b3ref_${hex}` };
      }
      return { token: current?.token ?? null };
   }

   return (action, payload) =>
      Object.values<string>(WIDGET_AUTH_SESSION_ACTIONS).includes(action)
         ? execute(action, payload)
         : undefined;
}
