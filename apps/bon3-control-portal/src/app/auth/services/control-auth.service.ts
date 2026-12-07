import { inject, Injectable, signal } from '@angular/core';
import { AuthService } from '@bon3/core';
import type {
   ControlUserProfile,
   SessionState
} from '../types/control-auth.service.types';
import { ControlAuthApi, controlAuthErrorKey } from './control-auth-api';

export class ControlAuthError extends Error {
   constructor(readonly i18nKey: string) {
      super(i18nKey);
   }
}

@Injectable({ providedIn: 'root' })
export class ControlAuthService {
   private readonly auth = inject(AuthService);
   private readonly api = inject(ControlAuthApi);
   private readonly profileKey = 'bon3_control_profile';
   readonly profile = signal<ControlUserProfile | null>(
      this.readStoredProfile()
   );
   private sessionState: SessionState = 'unknown';
   private sessionRequest: Promise<boolean> | null = null;

   async login(phone: string, password: string): Promise<void> {
      try {
         this.setProfile(await this.api.login(phone, password));
      } catch (error) {
         throw new ControlAuthError(controlAuthErrorKey(error));
      }
   }

   async setupAvailable(): Promise<boolean> {
      try {
         return (await this.api.setupStatus()).available === true;
      } catch {
         return false;
      }
   }

   async setup(phone: string, password: string): Promise<void> {
      try {
         this.setProfile(await this.api.setup(phone, password));
      } catch (error) {
         throw new ControlAuthError(controlAuthErrorKey(error));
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
      try {
         this.setProfile(
            await this.api.changePassword(currentPassword, newPassword)
         );
      } catch (error) {
         throw new ControlAuthError(
            controlAuthErrorKey(error, 'change-password')
         );
      }
   }

   async logout(): Promise<void> {
      try {
         await this.api.logout();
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
         this.setProfile(await this.api.me());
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
}
