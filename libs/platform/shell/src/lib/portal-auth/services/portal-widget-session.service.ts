import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { bon3ApiUrl, SKIP_AUTH, SKIP_REQUEST_MANAGER } from '@bon3/core';
import {
   WIDGET_AUTH_SESSION_ACTIONS,
   type WidgetAuthSessionAction,
   type WidgetAuthSessionResponse
} from '@bon3/widget-contracts';
import { firstValueFrom, timeout } from 'rxjs';
import { sessionCsrfHeaders } from '../utils/portal-viewer';
import { PortalAuthService } from './portal-auth.service';
import { PortalSessionReferenceService } from './portal-session-reference.service';

@Injectable({ providedIn: 'root' })
export class PortalWidgetSessionService {
   private readonly http = inject(HttpClient);
   private readonly auth = inject(PortalAuthService);
   private readonly references = inject(PortalSessionReferenceService);

   async execute(
      action: WidgetAuthSessionAction,
      portalName: string,
      assertMounted: () => void
   ): Promise<WidgetAuthSessionResponse> {
      assertMounted();
      const signingOut = action === WIDGET_AUTH_SESSION_ACTIONS.signOut;
      const verified = await this.auth.hasVerifiedSession(
         undefined,
         signingOut
      );
      assertMounted();
      const token = verified
         ? this.references.current(
              portalName,
              action === WIDGET_AUTH_SESSION_ACTIONS.rotate
           )
         : null;
      if (!token || !signingOut) return { token };

      const headers = sessionCsrfHeaders();
      if (!headers) return { token: null };
      await firstValueFrom(
         this.http
            .post(
               bon3ApiUrl('auth/portal/logout'),
               {},
               {
                  withCredentials: true,
                  headers: headers.set('X-Bon3-Portal', portalName),
                  context: new HttpContext()
                     .set(SKIP_AUTH, true)
                     .set(SKIP_REQUEST_MANAGER, true)
               }
            )
            .pipe(timeout({ first: 10000 }))
      );
      this.auth.clearSession();
      return { token: null };
   }
}
