import {
   HttpClient,
   HttpContext,
   HttpErrorResponse,
   HttpHeaders
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { SKIP_AUTH, SKIP_PORTAL_CONTEXT } from '@bon3/core';
import { firstValueFrom, type Observable } from 'rxjs';
import type {
   ApiEnvelope,
   ControlLoginResponse,
   ControlSetupStatus,
   ControlUserProfile
} from '../types/control-auth.service.types';

@Injectable({ providedIn: 'root' })
export class ControlAuthApi {
   private readonly http = inject(HttpClient);
   private readonly base = '/api/auth/control';

   login(phone: string, password: string): Promise<ControlLoginResponse> {
      return this.read(
         this.http.post<
            ControlLoginResponse | ApiEnvelope<ControlLoginResponse>
         >(`${this.base}/login`, { phone, password }, this.publicOptions())
      );
   }

   setup(phone: string, password: string): Promise<ControlLoginResponse> {
      return this.read(
         this.http.post<
            ControlLoginResponse | ApiEnvelope<ControlLoginResponse>
         >(`${this.base}/setup`, { phone, password }, this.publicOptions())
      );
   }

   setupStatus(): Promise<ControlSetupStatus> {
      return this.read(
         this.http.get<ControlSetupStatus | ApiEnvelope<ControlSetupStatus>>(
            `${this.base}/setup`,
            this.publicOptions()
         )
      );
   }

   me(): Promise<ControlUserProfile> {
      return this.read(
         this.http.get<ControlUserProfile | ApiEnvelope<ControlUserProfile>>(
            `${this.base}/me`,
            this.publicOptions()
         )
      );
   }

   changePassword(
      currentPassword: string,
      newPassword: string
   ): Promise<ControlUserProfile> {
      return this.read(
         this.http.put<ControlUserProfile | ApiEnvelope<ControlUserProfile>>(
            `${this.base}/password`,
            { currentPassword, newPassword },
            {
               withCredentials: true,
               headers: this.csrfHeaders()
            }
         )
      );
   }

   logout(): Promise<{ ok: boolean }> {
      return firstValueFrom(
         this.http.post<{ ok: boolean }>(
            '/api/auth/logout',
            {},
            {
               context: new HttpContext().set(SKIP_PORTAL_CONTEXT, true),
               withCredentials: true,
               headers: this.csrfHeaders()
            }
         )
      );
   }

   private publicOptions() {
      return {
         context: new HttpContext().set(SKIP_AUTH, true),
         withCredentials: true
      };
   }

   private async read<T>(request: Observable<T | ApiEnvelope<T>>): Promise<T> {
      const result = await firstValueFrom(request);
      return typeof result === 'object' && result !== null && 'data' in result
         ? result.data
         : result;
   }

   private csrfHeaders(): HttpHeaders | undefined {
      if (typeof document === 'undefined') return undefined;
      const cookie = document.cookie
         .split(';')
         .map(part => part.trim())
         .find(part => part.startsWith('b3_csrf='));
      if (!cookie) return undefined;
      const token = decodeURIComponent(cookie.slice('b3_csrf='.length));
      return token ? new HttpHeaders({ 'x-csrf-token': token }) : undefined;
   }
}

export function controlAuthErrorKey(
   error: unknown,
   action?: 'change-password'
): string {
   if (!(error instanceof HttpErrorResponse)) return 'error.unexpected';
   if (error.status >= 500) return 'error.http.5xx';
   if (error.status === 401) {
      return action === 'change-password' &&
         error.error?.code === 'control_password_invalid'
         ? 'control.password.current_invalid'
         : 'control.login.failed';
   }
   if (error.status === 409) return 'control.setup.completed';
   return `error.http.${error.status}`;
}
