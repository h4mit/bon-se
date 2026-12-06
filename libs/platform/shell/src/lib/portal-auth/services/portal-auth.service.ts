import { portalAuthErrorCode } from '../utils/portal-auth-error-code';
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
   bon3ApiUrl,
   RuntimeConfigService,
   SKIP_AUTH,
   SKIP_ERROR_TOAST,
   SKIP_SUCCESS_TOAST
} from '@bon3/core';
import {
   Bon3PageService,
   PortalMenuService,
   ServiceCategoryService
} from '@bon3/control-client';
import {
   readSessionCsrf,
   readSessionMarker,
   viewerKey,
   sessionCsrfHeaders,
   widgetPermissions
} from '../utils/portal-viewer';
import { firstValueFrom, timeout } from 'rxjs';
import { PortalSessionReferenceService } from './portal-session-reference.service';

export class PortalAuthError extends Error {
   constructor(readonly code: string) {
      super(code);
   }
}

@Injectable({ providedIn: 'root' })
export class PortalAuthService {
   private readonly http = inject(HttpClient);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly pages = inject(Bon3PageService);
   private readonly menu = inject(PortalMenuService);
   private readonly services = inject(ServiceCategoryService);
   private readonly references = inject(PortalSessionReferenceService);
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
         throw new PortalAuthError(portalAuthErrorCode(error));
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
         throw new PortalAuthError(portalAuthErrorCode(error));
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
         throw new PortalAuthError(portalAuthErrorCode(error));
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
         throw new PortalAuthError(portalAuthErrorCode(error));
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
         throw new PortalAuthError(portalAuthErrorCode(error));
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
         throw new PortalAuthError(portalAuthErrorCode(error));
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
         throw new PortalAuthError(portalAuthErrorCode(error));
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
         throw new PortalAuthError(portalAuthErrorCode(error));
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
         throw new PortalAuthError(portalAuthErrorCode(error));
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

   /** Recheck the current BFF session, or answer immediately if its cookie is absent. */
   async hasVerifiedSession(
      navigationId?: number,
      requireAvailable = false
   ): Promise<boolean> {
      if (readSessionMarker() === null) {
         await this.syncSession(navigationId);
         return false;
      }
      return requireAvailable
         ? this.requestSessionRefresh()
         : this.refreshSession(navigationId);
   }

   clearSession(): void {
      this.navigationSessionRequest = undefined;
      this.loadedSessionMarker = undefined;
      this.setProfile(null);
   }

   /** Reload server-owned authorization, once per router navigation. */
   refreshSession(navigationId?: number): Promise<boolean> {
      if (navigationId !== undefined) {
         if (this.navigationSessionRequest?.navigationId === navigationId) {
            return this.navigationSessionRequest.request;
         }
         const request = this.requestSessionRefresh().catch(() => false);
         this.navigationSessionRequest = { navigationId, request };
         return request;
      }
      return this.requestSessionRefresh().catch(() => false);
   }

   private requestSessionRefresh(): Promise<boolean> {
      this.references.invalidateChangedSession();
      if (!this.sessionRequest) {
         this.sessionRequest = this.loadSession().finally(() => {
            this.sessionRequest = null;
         });
      }
      return this.sessionRequest;
   }

   private async loadSession(): Promise<boolean> {
      const initialCsrf = readSessionCsrf();
      try {
         const verified = await this.loadSessionProfile();
         // A login or cookie rotation may have occurred while /me was in flight.
         const csrf = readSessionCsrf();
         if (!verified && csrf && csrf !== initialCsrf)
            return await this.loadSessionProfile();
         return verified;
      } finally {
         // Read after a possible refresh, which may rotate the cookie.
         this.loadedSessionMarker = readSessionMarker();
      }
   }

   private async loadSessionProfile(): Promise<boolean> {
      this.sessionUnavailableState.set(false);
      const csrfBeforeRequest = readSessionCsrf();
      try {
         return await this.loadVerifiedProfile();
      } catch (error) {
         // Only an expired access token (401) is worth a refresh attempt -
         // any other failure means there's nothing to recover here. The
         // profile is kept until the refresh settles so the viewer does not
         // flip to anonymous and back (and refetch everything twice).
         if (readSessionCsrf() !== csrfBeforeRequest) {
            this.setProfile(null);
            return false;
         }
         if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
            this.setProfile(null);
            throw error;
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
         return await this.loadVerifiedProfile();
      } catch (error) {
         this.setProfile(null);
         if (error instanceof HttpErrorResponse && error.status === 401)
            return false;
         throw error;
      }
   }

   private async loadVerifiedProfile(): Promise<boolean> {
      const csrf = readSessionCsrf();
      const profile = await this.me();
      const current = readSessionCsrf() === csrf;
      this.setProfile(current ? profile : null, csrf);
      return current;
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
         throw new PortalAuthError(portalAuthErrorCode(error));
      }
   }

   clearChallenge(): void {
      this.challengeState.set(null);
   }

   private save(challenge: PortalLoginChallenge): void {
      this.challengeState.set(challenge);
   }

   private baseUrl(): string {
      return bon3ApiUrl('auth');
   }

   /** Update per-user data when sign-in or KYC changes the viewer. */
   private setProfile(
      profile: PortalUserProfile | null,
      csrf: string | null = null
   ): void {
      this.references.update(profile, csrf);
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
}
