import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { metabaseApiUrl } from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';
import { PortalAuthError } from './portal-auth.service';

@Injectable({ providedIn: 'root' })
export class PortalCredentialVerificationService {
   private readonly http = inject(HttpClient);

   async check(username: string, password: string): Promise<void> {
      try {
         await firstValueFrom(
            this.http.post(
               `${metabaseApiUrl('auth')}/portal/check-credentials`,
               { username, password },
               { withCredentials: true }
            )
         );
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   private errorCode(error: unknown): string {
      if (!(error instanceof HttpErrorResponse)) return 'error.unexpected';
      if (error.status === 400 || error.status === 401) {
         return 'auth.credentials_invalid';
      }
      if (error.status === 429) return 'auth.too_many_attempts';
      if (error.status >= 500) return 'auth.service_unavailable';
      return 'auth.request_failed';
   }
}
