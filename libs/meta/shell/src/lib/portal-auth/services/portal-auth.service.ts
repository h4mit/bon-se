import type {
   PortalLoginChallenge,
   PortalPasswordResetChallenge,
   StartResponse,
   ApiEnvelope,
   PortalUserProfile
} from '../types/portal-auth.service.types';
import {
   HttpClient,
   HttpContext,
   HttpErrorResponse
} from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import {
   ANONYMOUS_VIEWER,
   metabaseApiUrl,
   RuntimeConfigService,
   SKIP_AUTH,
   SKIP_ERROR_TOAST,
   SKIP_SUCCESS_TOAST
} from '@metabase-workspace/meta/core';
import {
   MetabasePageService,
   PortalMenuService,
   ServiceCategoryService
} from '@metabase-workspace/control/client';
import {
   readSessionMarker,
   viewerKey,
   sessionCsrfHeaders,
   widgetPermissions
} from '../utils/portal-viewer';
import { firstValueFrom, timeout } from 'rxjs';

export class PortalAuthError extends Error {
   constructor(readonly code: string) {
      super(code);
   }
}

@Injectable({ providedIn: 'root' })
export class PortalAuthService {
   private readonly http = inject(HttpClient);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly pages = inject(MetabasePageService);
   private readonly menu = inject(PortalMenuService);
   private readonly services = inject(ServiceCategoryService);
   /** Session marker (see readSessionMarker) when the profile last loaded. */
   private loadedSessionMarker: string | null | undefined;
   private readonly challengeState = signal<PortalLoginChallenge | null>(null);
   private readonly profileState = signal<PortalUserProfile | null>(null);
   private readonly passwordResetState =
      signal<PortalPasswordResetChallenge | null>(null);
   private readonly registrationState = signal<PortalLoginChallenge | null>(
      null
   );
   private readonly sessionUnavailableState = signal(false);
   readonly sessionUnavailable = this.sessionUnavailableState.asReadonly();
   private sessionRequest: Promise<boolean> | null = null;
   private navigationSessionRequest:
      { navigationId: number; request: Promise<boolean> } | undefined;
   readonly challenge = this.challengeState.asReadonly();
   readonly profile = this.profileState.asReadonly();
   readonly isAuthenticated = computed(() => this.profileState() !== null);
   readonly hasChallenge = computed(() => this.challengeState() !== null);
   readonly passwordReset = this.passwordResetState.asReadonly();
   readonly registration = this.registrationState.asReadonly();

   async start(username: string, password: string): Promise<void> {
      try {
         const response = await firstValueFrom(
            this.http.post<StartResponse | ApiEnvelope<StartResponse>>(
               `${this.baseUrl()}/portal/start`,
               { username, password },
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
         const payload = this.unwrap(response);
         this.save({
            username,
            expiresIn: payload.expiresIn ?? 120,
            otpLength: payload.otpLength ?? 5
         });
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   async verify(otp: string): Promise<void> {
      const challenge = this.challengeState();
      if (!challenge) throw new PortalAuthError('auth.challenge_missing');
      try {
         await firstValueFrom(
            this.http.post(
               `${this.baseUrl()}/portal/verify-otp`,
               { otp },
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
         this.setProfile(null);
         this.clearChallenge();
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   async startPasswordReset(
      phone: string,
      nationalCode: string
   ): Promise<void> {
      try {
         const response = await firstValueFrom(
            this.http.post<
               (StartResponse & { phone?: string }) | ApiEnvelope<StartResponse>
            >(
               `${this.baseUrl()}/portal/password-reset/start`,
               { phone, nationalCode },
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
         const payload = this.unwrap(response);
         this.passwordResetState.set({
            phone,
            nationalCode,
            expiresIn: payload.expiresIn ?? 120,
            otpLength: payload.otpLength ?? 5
         });
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   async startRegistration(input: {
      username: string;
      phone: string;
      nationalCode: string;
      password: string;
      passwordConfirmation: string;
   }): Promise<void> {
      try {
         const response = await firstValueFrom(
            this.http.post<
               (StartResponse & { phone?: string }) | ApiEnvelope<StartResponse>
            >(`${this.baseUrl()}/portal/register`, input, {
               context: new HttpContext().set(SKIP_AUTH, true),
               withCredentials: true
            })
         );
         const payload = this.unwrap(response);
         this.registrationState.set({
            username: input.username,
            expiresIn: payload.expiresIn ?? 120,
            otpLength: payload.otpLength ?? 5
         });
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   async verifyRegistration(otp: string): Promise<void> {
      if (!this.registrationState())
         throw new PortalAuthError('auth.challenge_missing');
      try {
         await firstValueFrom(
            this.http.post(
               `${this.baseUrl()}/portal/register/verify`,
               { otp },
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
         this.registrationState.set(null);
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   async resendRegistration(): Promise<void> {
      if (!this.registrationState())
         throw new PortalAuthError('auth.challenge_missing');
      try {
         await firstValueFrom(
            this.http.post(
               `${this.baseUrl()}/portal/register/resend`,
               {},
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   clearRegistration(): void {
      this.registrationState.set(null);
   }

   async verifyPasswordReset(otp: string): Promise<void> {
      if (!this.passwordResetState())
         throw new PortalAuthError('auth.challenge_missing');
      try {
         await firstValueFrom(
            this.http.post(
               `${this.baseUrl()}/portal/password-reset/verify`,
               { otp },
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   async resendPasswordReset(): Promise<void> {
      if (!this.passwordResetState())
         throw new PortalAuthError('auth.challenge_missing');
      try {
         await firstValueFrom(
            this.http.post(
               `${this.baseUrl()}/portal/password-reset/resend`,
               {},
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   async completePasswordReset(password: string): Promise<void> {
      if (!this.passwordResetState())
         throw new PortalAuthError('auth.challenge_missing');
      try {
         await firstValueFrom(
            this.http.post(
               `${this.baseUrl()}/portal/password-reset/complete`,
               { password },
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
         this.passwordResetState.set(null);
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   clearPasswordReset(): void {
      this.passwordResetState.set(null);
   }

   ensureSession(navigationId?: number): Promise<boolean> {
      if (this.profileState()) return Promise.resolve(true);
      return this.refreshSession(navigationId);
   }

   /**
    * Reloads the profile only when the BFF session changed since the last
    * load (sign-in, sign-out or rotation). Unchanged sessions cost nothing,
    * and a missing session cookie clears the profile without a request.
    */
   async syncSession(navigationId?: number): Promise<void> {
      const marker = readSessionMarker();
      if (marker !== this.loadedSessionMarker) {
         if (marker === null) {
            this.loadedSessionMarker = null;
            this.setProfile(null);
         } else {
            await this.refreshSession(navigationId);
         }
      }
   }

   /**
    * Whether the BFF confirms a signed-in session right now, ignoring the
    * cached profile (it may be stale, e.g. signed in or out in another tab,
    * or an expired token that sent the viewer to login). Without a session
    * cookie this answers false without a request.
    */
   async hasVerifiedSession(navigationId?: number): Promise<boolean> {
      if (readSessionMarker() === null) {
         await this.syncSession(navigationId);
         return false;
      }
      return this.refreshSession(navigationId);
   }

   /** Reload server-owned authorization, once per router navigation. */
   refreshSession(navigationId?: number): Promise<boolean> {
      if (navigationId !== undefined) {
         if (this.navigationSessionRequest?.navigationId === navigationId) {
            return this.navigationSessionRequest.request;
         }
         const request = this.requestSessionRefresh();
         this.navigationSessionRequest = { navigationId, request };
         return request;
      }
      return this.requestSessionRefresh();
   }

   private requestSessionRefresh(): Promise<boolean> {
      if (!this.sessionRequest) {
         this.sessionRequest = this.loadSession().finally(() => {
            this.sessionRequest = null;
         });
      }
      return this.sessionRequest;
   }

   private async loadSession(): Promise<boolean> {
      try {
         return await this.loadSessionProfile();
      } finally {
         // Read after a possible refresh, which may rotate the cookie.
         this.loadedSessionMarker = readSessionMarker();
      }
   }

   private async loadSessionProfile(): Promise<boolean> {
      this.sessionUnavailableState.set(false);
      try {
         this.setProfile(await this.me());
         return true;
      } catch (error) {
         // Only an expired access token (401) is worth a refresh attempt -
         // any other failure means there's nothing to recover here. The
         // profile is kept until the refresh settles so the viewer does not
         // flip to anonymous and back (and refetch everything twice).
         if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
            this.setProfile(null);
            return false;
         }
      }
      // No CSRF cookie means no session: there is nothing to refresh.
      const headers = sessionCsrfHeaders();
      if (!headers) {
         this.setProfile(null);
         return false;
      }
      try {
         await firstValueFrom(
            this.http
               .post(
                  `${this.baseUrl()}/portal/refresh`,
                  {},
                  {
                     // A silent background refresh: no toast either way.
                     context: new HttpContext()
                        .set(SKIP_AUTH, true)
                        .set(SKIP_ERROR_TOAST, true)
                        .set(SKIP_SUCCESS_TOAST, true),
                     withCredentials: true,
                     headers
                  }
               )
               .pipe(timeout({ first: 10000 }))
         );
         this.setProfile(await this.me());
         return true;
      } catch {
         this.setProfile(null);
         return false;
      }
   }

   /**
    * Marks the session as unavailable, distinct from "not logged in". Used
    * when a profile loaded successfully but is missing data (e.g. kyc_level)
    * that pages reachable from the menu require to render safely.
    */
   markSessionUnavailable(): void {
      this.sessionUnavailableState.set(true);
   }

   private async me(): Promise<PortalUserProfile> {
      const response = await firstValueFrom(
         this.http
            .get<PortalUserProfile | ApiEnvelope<PortalUserProfile>>(
               `${this.baseUrl()}/portal/me`,
               {
                  context: new HttpContext()
                     .set(SKIP_AUTH, true)
                     .set(SKIP_ERROR_TOAST, true),
                  withCredentials: true
               }
            )
            .pipe(timeout({ first: 10000 }))
      );
      return this.unwrap(response);
   }

   async resend(): Promise<void> {
      const challenge = this.challengeState();
      if (!challenge) throw new PortalAuthError('auth.challenge_missing');
      try {
         await firstValueFrom(
            this.http.post(
               `${this.baseUrl()}/portal/resend-otp`,
               {},
               {
                  context: new HttpContext().set(SKIP_AUTH, true),
                  withCredentials: true
               }
            )
         );
      } catch (error) {
         throw new PortalAuthError(this.errorCode(error));
      }
   }

   clearChallenge(): void {
      this.challengeState.set(null);
   }

   private save(challenge: PortalLoginChallenge): void {
      this.challengeState.set(challenge);
   }

   private baseUrl(): string {
      return metabaseApiUrl('auth');
   }

   /**
    * Publishes the viewer identity and, when it changed, refetches every
    * per-user response already on screen (menu, service catalog, pages) so
    * widgets gated by sign-in or KYC level appear without a page reload.
    */
   private setProfile(profile: PortalUserProfile | null): void {
      this.profileState.set(profile);
      this.runtime.setWidgetPermissions(widgetPermissions(profile));
      const viewer = profile ? viewerKey(profile) : ANONYMOUS_VIEWER;
      if (viewer !== this.runtime.viewer()) {
         this.runtime.setViewer(viewer);
         this.menu.refresh();
         this.services.refresh();
         this.pages.refresh();
      }
   }

   private unwrap<T>(response: T | ApiEnvelope<T>): T {
      return typeof response === 'object' &&
         response !== null &&
         'data' in response
         ? response.data
         : response;
   }

   private errorCode(error: unknown): string {
      if (!(error instanceof HttpErrorResponse)) return 'error.unexpected';
      const responseCode =
         typeof error.error === 'object' &&
         error.error !== null &&
         typeof (error.error as { code?: unknown }).code === 'string'
            ? (error.error as { code: string }).code
            : '';
      if (
         responseCode === 'missing_password_reset_challenge' ||
         responseCode === 'invalid_password_reset_challenge' ||
         responseCode === 'missing_registration_challenge' ||
         responseCode === 'invalid_registration_challenge'
      )
         return 'auth.challenge_missing';
      if (responseCode === 'metapod_auth_conflict')
         return 'auth.registration.exists';
      if (responseCode === 'metapod_request_rejected')
         return 'auth.registration.identity-invalid';
      if (error.status === 401) return 'auth.credentials_invalid';
      if (error.status === 429) return 'auth.too_many_attempts';
      if (error.status >= 500) return 'auth.service_unavailable';
      return 'auth.request_failed';
   }
}
