import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
   metabaseApiUrl,
   SKIP_AUTH,
   SKIP_ERROR_TOAST,
   SKIP_PORTAL_CONTEXT,
   SKIP_SUCCESS_TOAST
} from '@metabase-workspace/meta/core';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PortalLogoutService {
   private readonly http = inject(HttpClient);

   async run(): Promise<void> {
      try {
         await firstValueFrom(
            this.http
               .post(
                  `${metabaseApiUrl('auth')}/logout`,
                  {},
                  {
                     context: new HttpContext()
                        .set(SKIP_AUTH, true)
                        .set(SKIP_ERROR_TOAST, true)
                        .set(SKIP_PORTAL_CONTEXT, true)
                        .set(SKIP_SUCCESS_TOAST, true),
                     withCredentials: true
                  }
               )
               .pipe(timeout({ first: 10000 }))
         );
      } catch {
         // Recovery still continues to login when the expired session is unreachable.
      }
   }
}
