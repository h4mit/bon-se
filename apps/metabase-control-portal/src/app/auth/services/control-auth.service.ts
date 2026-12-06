import type {
   ControlLoginResponse,
   ControlUserProfile,
   ApiEnvelope,
   ControlSetupStatus,
   SessionState
} from '../types/control-auth.service.types';
import {
   HttpClient,
   HttpContext,
   HttpErrorResponse,
   HttpHeaders
} from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import {
   AuthService,
   SKIP_AUTH,
   SKIP_PORTAL_CONTEXT
} from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';

export class ControlAuthError extends Error {
   constructor(readonly i18nKey: string) {
      super(i18nKey);
   }
}

@Injectable({ providedIn: 'root' })
export class ControlAuthService {
   private readonly auth = inject(AuthService);
   private readonly http = inject(HttpClient);
   private readonly authBaseUrl = '/api/auth';
   private readonly profileKey = 'metabank_control_profile';
   readonly profile = signal<ControlUserProfile | null>(
      this.readStoredProfile()
   );
   private sessionState: SessionState = 'unknown';
   private sessionRequest: Promise<boolean> | null = null;

   async login(phone: string, password: string): Promise<void> {
      try {
         const result = await firstValueFrom(
            this.http.post<
               ControlLoginResponse | ApiEnvelope<ControlLoginResponse>
            >(
               `${this.authBaseUrl}/control/login`,
               { phone, password },
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
         this.setProfile(this.unwrap(result));
      } catch (error) {
         throw new ControlAuthError(this.resolveErrorKey(error));
      }
   }

   async setupAvailable(): Promise<boolean> {
      try {
         const result = await firstValueFrom(
            this.http.get<ControlSetupStatus | ApiEnvelope<ControlSetupStatus>>(
               `${this.authBaseUrl}/control/setup`,
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
         return this.unwrap(result).available === true;
      } catch {
         return false;
      }
   }

   async setup(phone: string, password: string): Promise<void> {
      try {
         const result = await firstValueFrom(
            this.http.post<
               ControlLoginResponse | ApiEnvelope<ControlLoginResponse>
            >(
               `${this.authBaseUrl}/control/setup`,
               { phone, password },
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
         this.setProfile(this.unwrap(result));
      } catch (error) {
         throw new ControlAuthError(this.resolveErrorKey(error));
      }
   }

   async ensureSession(): Promise<boolean> {
      if (this.sessionState === 'authenticated') return true;
      if (this.sessionState === 'unauthenticated') return false;
      if (this.sessionRequest) return this.sessionRequest;

      const request = this.loadSession();
      this.sessionRequest = request;
      try {
         return await request;
      } finally {
         if (this.sessionRequest === request) this.sessionRequest = null;
      }
   }

   async changePassword(
      currentPassword: string,
      newPassword: string
   ): Promise<void> {
      const csrf = this.cookieValue('mb_csrf');
      try {
         const result = await firstValueFrom(
            this.http.put<ControlUserProfile | ApiEnvelope<ControlUserProfile>>(
               `${this.authBaseUrl}/control/password`,
               { currentPassword, newPassword },
               {
                  withCredentials: true,
                  headers: csrf
                     ? new HttpHeaders({ 'x-csrf-token': csrf })
                     : undefined
               }
            )
         );
         this.setProfile(this.unwrap(result));
      } catch (error) {
         throw new ControlAuthError(this.resolveErrorKey(error));
      }
   }

   async logout(): Promise<void> {
      const csrf = this.cookieValue('mb_csrf');
      const headers = csrf
         ? new HttpHeaders({ 'x-csrf-token': csrf })
         : undefined;
      try {
         await firstValueFrom(
            this.http.post<{ ok: boolean }>(
               `${this.authBaseUrl}/logout`,
               {},
               {
                  context: new HttpContext().set(SKIP_PORTAL_CONTEXT, true),
                  withCredentials: true,
                  headers
               }
            )
         );
      } finally {
         this.clearProfile();
         this.auth.logout();
      }
   }

   hasPermission(permission: string): boolean {
      return this.profile()?.permissions.includes(permission) ?? false;
   }

   private setProfile(payload: ControlUserProfile): void {
      const profile = {
         phone: payload.phone,
         roles: payload.roles ?? [],
         permissions: payload.permissions ?? [],
         mustChangePassword: payload.mustChangePassword === true
      };
      this.profile.set(profile);
      this.sessionState = 'authenticated';
      if (typeof localStorage !== 'undefined')
         localStorage.setItem(this.profileKey, JSON.stringify(profile));
   }

   private clearProfile(): void {
      this.profile.set(null);
      this.sessionState = 'unauthenticated';
      if (typeof localStorage !== 'undefined')
         localStorage.removeItem(this.profileKey);
   }

   private async loadSession(): Promise<boolean> {
      try {
         const result = await firstValueFrom(
            this.http.get<ControlUserProfile | ApiEnvelope<ControlUserProfile>>(
               `${this.authBaseUrl}/control/me`,
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
         this.setProfile(this.unwrap(result));
         return true;
      } catch {
         this.clearProfile();
         return false;
      }
   }

   private readStoredProfile(): ControlUserProfile | null {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(this.profileKey);
      if (!raw) return null;
      try {
         return JSON.parse(raw) as ControlUserProfile;
      } catch {
         localStorage.removeItem(this.profileKey);
         return null;
      }
   }

   private resolveErrorKey(error: unknown): string {
      if (!(error instanceof HttpErrorResponse)) return 'error.unexpected';
      if (error.status >= 500) return 'error.http.5xx';
      if (error.status === 401) return 'control.login.failed';
      if (error.status === 409) return 'control.setup.completed';
      return `error.http.${error.status}`;
   }

   private unwrap<T>(response: T | ApiEnvelope<T>): T {
      return typeof response === 'object' &&
         response !== null &&
         'data' in response
         ? response.data
         : response;
   }

   private cookieValue(name: string): string | undefined {
      if (typeof document === 'undefined') return undefined;
      const value = document.cookie
         .split(';')
         .map(part => part.trim())
         .find(part => part.startsWith(`${name}=`));
      if (!value) return undefined;
      return decodeURIComponent(value.split('=').slice(1).join('='));
   }
}
