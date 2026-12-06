import type { AuthTokens, ApiEnvelope } from '../types/auth.service.types';

import {
   HttpClient,
   HttpContext,
   HttpContextToken,
   HttpErrorResponse,
   HttpHeaders
} from '@angular/common/http';
import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, map, Observable, share, throwError } from 'rxjs';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

export const AUTH_API_BASE = new InjectionToken<string>('AUTH_API_BASE', {
   providedIn: 'root',
   factory: () => '/api/auth'
});
export const AUTH_REFRESH_WITH_COOKIE = new InjectionToken<boolean>(
   'AUTH_REFRESH_WITH_COOKIE',
   { providedIn: 'root', factory: () => false }
);

@Injectable({ providedIn: 'root' })
export class AuthService {
   private readonly http = inject(HttpClient);
   private readonly router = inject(Router);
   private readonly apiBase = inject(AUTH_API_BASE);
   private readonly useCookieRefresh = inject(AUTH_REFRESH_WITH_COOKIE);

   private static readonly REFRESH_KEY = 'bon3_rt';

   private accessToken: string | null = null;

   private refreshInProgress$: Observable<string> | null = null;

   readonly isAuthenticated = signal(
      !this.useCookieRefresh
         ? !!localStorage.getItem(AuthService.REFRESH_KEY)
         : false
   );

   constructor() {
      if (this.useCookieRefresh)
         localStorage.removeItem(AuthService.REFRESH_KEY);
   }

   getAccessToken(): string | null {
      return this.accessToken;
   }

   setTokens(tokens: AuthTokens): void {
      this.accessToken = tokens.accessToken;
      if (!this.useCookieRefresh) {
         localStorage.setItem(AuthService.REFRESH_KEY, tokens.refreshToken);
      }
      this.isAuthenticated.set(true);
   }

   clearTokens(): void {
      this.accessToken = null;

      localStorage.removeItem(AuthService.REFRESH_KEY);
      this.isAuthenticated.set(false);
   }

   refresh(): Observable<string> {
      if (this.refreshInProgress$) {
         return this.refreshInProgress$;
      }

      const storedRefresh = localStorage.getItem(AuthService.REFRESH_KEY);
      if (!this.useCookieRefresh && !storedRefresh) {
         return throwError(() => new Error('No refresh token stored'));
      }
      const csrfHeaders = this.useCookieRefresh
         ? this.cookieCsrfHeaders()
         : undefined;
      // No CSRF cookie means no session: there is nothing to refresh.
      if (this.useCookieRefresh && !csrfHeaders) {
         this.clearTokens();
         return throwError(
            () =>
               new HttpErrorResponse({
                  status: 401,
                  error: { code: 'missing_session' }
               })
         );
      }
      const body = this.useCookieRefresh ? {} : { refreshToken: storedRefresh };

      this.refreshInProgress$ = this.http
         .post<AuthTokens | ApiEnvelope<AuthTokens>>(
            `${this.apiBase}/refresh`,
            body,
            {
               context: new HttpContext().set(SKIP_AUTH, true),
               withCredentials: this.useCookieRefresh,
               headers: csrfHeaders
            }
         )
         .pipe(
            map(response => {
               if (this.useCookieRefresh) {
                  // The BFF returns { ok: true }; tokens stay in HttpOnly cookies.
                  this.accessToken = null;
                  this.isAuthenticated.set(true);
                  return '';
               }
               const tokens = this.unwrap(response);
               this.setTokens(tokens);
               return tokens.accessToken;
            }),
            catchError(err => {
               this.clearTokens();
               return throwError(() => err);
            }),
            finalize(() => {
               this.refreshInProgress$ = null;
            }),
            share()
         );

      return this.refreshInProgress$;
   }

   private cookieCsrfHeaders(): HttpHeaders | undefined {
      const cookie = document.cookie
         .split(';')
         .map(value => value.trim())
         .find(value => value.startsWith('b3_csrf='));
      if (!cookie) return undefined;
      const token = decodeURIComponent(cookie.split('=').slice(1).join('='));
      return new HttpHeaders({ 'x-csrf-token': token });
   }

   logout(): void {
      this.clearTokens();
      this.router.navigate(['/login']);
   }

   private unwrap(response: AuthTokens | ApiEnvelope<AuthTokens>): AuthTokens {
      if ('accessToken' in response) return response;
      return response.data;
   }
}
