import { inject, Injectable } from '@angular/core';
import {
   LocalizationService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import type {
   WidgetBiometricEnableRequest,
   WidgetBiometricEnableResponse,
   WidgetBiometricForgetResponse,
   WidgetBiometricLoginResponse,
   WidgetBiometricStatus
} from '@metabase-workspace/meta/widget-contracts';
import { PortalAuthError, PortalAuthService } from './portal-auth.service';
import { CapacitorPortalBiometricAdapter } from './portal-biometric-native.adapter';
import { PortalCredentialVerificationService } from './portal-credential-verification.service';
import {
   biometricMethod,
   type PortalBiometricCredentials,
   type PortalBiometricErrorShape,
   type PortalBiometricPrompt
} from '../types/portal-biometric.types';

export class PortalBiometricError extends Error {
   constructor(readonly code: string) {
      super(code);
   }
}

@Injectable({ providedIn: 'root' })
export class PortalBiometricService {
   private readonly i18n = inject(LocalizationService);
   private readonly native = inject(CapacitorPortalBiometricAdapter);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly auth = inject(PortalAuthService);
   private readonly credentials = inject(PortalCredentialVerificationService);

   async status(): Promise<WidgetBiometricStatus> {
      if (!this.native.isNativeAvailable()) return this.unavailableStatus();

      try {
         const availability = await this.native.availability();
         const enrolled =
            availability.isAvailable && availability.strongBiometryIsAvailable;
         const credentialSaved = enrolled
            ? await this.native.isSaved(this.serverKey())
            : false;
         return {
            available:
               availability.isAvailable &&
               availability.biometryType >= 1 &&
               availability.biometryType <= 6,
            enrolled,
            credentialSaved,
            method: biometricMethod(availability.biometryType)
         };
      } catch {
         return this.unavailableStatus();
      }
   }

   async enable(
      request: WidgetBiometricEnableRequest
   ): Promise<WidgetBiometricEnableResponse> {
      this.assertCredentials(request);
      if (!(await this.auth.hasVerifiedSession())) {
         throw new PortalBiometricError('biometric_session_required');
      }
      const status = await this.status();
      if (!status.available || !status.enrolled) {
         throw new PortalBiometricError('biometric_unavailable');
      }

      try {
         await this.credentials.check(request.username, request.password);
         await this.native.save(this.serverKey(), request, this.prompt());
         return { enabled: true };
      } catch (error) {
         if (error instanceof PortalAuthError) throw error;
         throw new PortalBiometricError(this.nativeErrorCode(error));
      }
   }

   async login(): Promise<WidgetBiometricLoginResponse> {
      if (!this.native.isNativeAvailable()) {
         throw new PortalBiometricError('biometric_unavailable');
      }

      let credentials: PortalBiometricCredentials;
      try {
         credentials = await this.native.read(this.serverKey(), this.prompt());
      } catch (error) {
         const code = this.nativeErrorCode(error);
         if (code === 'biometric_credential_missing') {
            await this.forget().catch(() => ({ forgotten: true as const }));
         }
         throw new PortalBiometricError(code);
      }

      try {
         await this.auth.start(credentials.username, credentials.password);
      } catch (error) {
         if (
            error instanceof PortalAuthError &&
            error.code === 'auth.credentials_invalid'
         ) {
            await this.forget().catch(() => ({ forgotten: true as const }));
         }
         throw error;
      }

      const challenge = this.auth.challenge();
      if (!challenge) throw new PortalAuthError('auth.challenge_missing');
      return {
         status: 'otp_required',
         expiresIn: challenge.expiresIn,
         otpLength: challenge.otpLength
      };
   }

   async forget(): Promise<WidgetBiometricForgetResponse> {
      if (this.native.isNativeAvailable()) {
         try {
            await this.native.remove(this.serverKey());
         } catch (error) {
            if (
               this.nativeErrorCode(error) !== 'biometric_credential_missing'
            ) {
               throw new PortalBiometricError('biometric_storage_failed');
            }
         }
      }
      return { forgotten: true };
   }

   private assertCredentials(request: WidgetBiometricEnableRequest): void {
      const username = request?.username;
      const password = request?.password;
      if (
         typeof username !== 'string' ||
         username.length < 3 ||
         username.length > 128 ||
         typeof password !== 'string' ||
         password.length < 8 ||
         password.length > 128
      ) {
         throw new PortalBiometricError('biometric_credentials_invalid');
      }
   }

   private serverKey(): string {
      return `metabase.portal:${this.runtime.config().tenantId}`;
   }

   private prompt(): PortalBiometricPrompt {
      return {
         title: this.i18n.t('auth.biometric.title'),
         reason: this.i18n.t('auth.biometric.reason'),
         cancel: this.i18n.t('auth.biometric.cancel')
      };
   }

   private nativeErrorCode(error: unknown): string {
      const code = (error as PortalBiometricErrorShape | null)?.code;
      if (code === 21 || code === '21') return 'biometric_credential_missing';
      if (code === 2 || code === 4 || code === '2' || code === '4') {
         return 'biometric_locked';
      }
      if (
         code === 11 ||
         code === 15 ||
         code === 16 ||
         code === 17 ||
         code === '11' ||
         code === '15' ||
         code === '16' ||
         code === '17'
      ) {
         return 'biometric_cancelled';
      }
      if (code === 1 || code === 3 || code === '1' || code === '3') {
         return 'biometric_unavailable';
      }
      return 'biometric_failed';
   }

   private unavailableStatus(): WidgetBiometricStatus {
      return {
         available: false,
         enrolled: false,
         credentialSaved: false,
         method: 'unknown'
      };
   }
}
