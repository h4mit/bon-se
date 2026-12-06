import { Injectable } from '@nestjs/common';
import type {
   KeycloakIdentity,
   KeycloakTokenSet,
   PortalPermissionCatalog,
   PortalProfilePolicy
} from '@bon3/control-contracts';
import { keycloakProjectMap } from '../../../../../config/keycloak-project-map';
import { resourcePermissions } from '../helper/keycloak-permissions';
import { keycloakEndpoints } from '../helper/keycloak-endpoints';
import { KeycloakHttpClient } from './keycloak-http.client';
import { toKeycloakIdentity } from '../mapper/keycloak-identity.mapper';
import {
   toChallenge,
   toLoginVerification,
   toResetToken,
   toTokenSet,
   toUsernameChallenge
} from '../helper/keycloak-payload';
import type {
   KeycloakChallenge,
   KeycloakLoginVerification,
   KeycloakPasswordResetToken,
   KeycloakUsernameChallenge
} from '../types/keycloak-payload.types';

export type {
   KeycloakChallenge,
   KeycloakLoginVerification,
   KeycloakPasswordResetToken
};

/**
 * Keycloak's authentication API: login and registration OTP flows, password
 * reset and profile use the Bon3 realm extension. Keycloak handles token
 * rotation and logout through its standard OpenID Connect endpoints.
 */
@Injectable()
export class KeycloakAuthClient {
   private readonly paths = keycloakEndpoints();
   private readonly projectMap = keycloakProjectMap();

   constructor(private readonly http: KeycloakHttpClient) {}

   async forgotUsername(
      project: string,
      phone: string
   ): Promise<KeycloakUsernameChallenge> {
      return toUsernameChallenge(
         await this.http.data(this.paths.usernameForgot, {
            method: 'POST',
            body: { project: this.providerProject(project), phone }
         })
      );
   }

   async verifyForgotUsername(
      challengeId: string,
      otp: string,
      username: string
   ): Promise<void> {
      await this.http.send(this.paths.usernameForgotVerify, {
         method: 'POST',
         body: { challenge_id: challengeId, otp, username }
      });
   }

   async startLogin(
      project: string,
      input: { username: string; password: string }
   ): Promise<KeycloakChallenge> {
      return toChallenge(
         await this.post(this.paths.loginStart, {
            project: this.providerProject(project),
            username: input.username,
            password: input.password
         })
      );
   }

   async resendOtp(challengeId: string): Promise<void> {
      await this.http.send(this.paths.otpResend, {
         method: 'POST',
         body: { challenge_id: challengeId }
      });
   }

   async verifyOtp(
      challengeId: string,
      otp: string
   ): Promise<KeycloakLoginVerification> {
      return toLoginVerification(
         await this.post(this.paths.otpVerify, {
            challenge_id: challengeId,
            otp
         })
      );
   }

   async startRegistration(
      project: string,
      input: {
         username: string;
         phone: string;
         nationalCode: string;
         password: string;
         passwordConfirmation: string;
         referral_code?: string;
      }
   ): Promise<KeycloakChallenge> {
      return toChallenge(
         await this.post(this.paths.register, {
            project: this.providerProject(project),
            username: input.username,
            mobile: input.phone,
            password: input.password,
            password_confirmation: input.passwordConfirmation,
            national_code: input.nationalCode,
            ...(input.referral_code
               ? { referral_code: input.referral_code }
               : {})
         })
      );
   }

   async verifyRegistration(challengeId: string, otp: string): Promise<void> {
      await this.http.send(this.paths.registerVerify, {
         method: 'POST',
         body: { challenge_id: challengeId, otp }
      });
   }

   async resendRegistration(challengeId: string): Promise<void> {
      await this.http.send(this.paths.registerResend, {
         method: 'POST',
         body: { challenge_id: challengeId }
      });
   }

   async startPasswordReset(
      project: string,
      input: { phone: string; nationalCode: string }
   ): Promise<KeycloakChallenge> {
      return toChallenge(
         await this.post(this.paths.passwordResetStart, {
            project: this.providerProject(project),
            phone: input.phone,
            national_code: input.nationalCode
         })
      );
   }

   async verifyPasswordReset(
      challengeId: string,
      otp: string
   ): Promise<KeycloakPasswordResetToken> {
      return toResetToken(
         await this.post(this.paths.passwordResetVerify, {
            challenge_id: challengeId,
            otp
         })
      );
   }

   async resendPasswordReset(challengeId: string): Promise<void> {
      await this.http.send(this.paths.passwordResetResend, {
         method: 'POST',
         body: { challenge_id: challengeId }
      });
   }

   async completePasswordReset(
      resetToken: string,
      password: string
   ): Promise<void> {
      await this.http.send(this.paths.passwordResetComplete, {
         method: 'POST',
         body: { reset_token: resetToken, password }
      });
   }

   /** Sets the first password with the one-time token of a forced change. */
   async setFirstPassword(
      passwordChangeToken: string,
      password: string
   ): Promise<void> {
      await this.http.send(this.paths.firstPassword, {
         method: 'POST',
         body: { password_change_token: passwordChangeToken, password }
      });
   }

   async refresh(refreshToken: string): Promise<KeycloakTokenSet> {
      return toTokenSet(
         await this.http.token(this.paths.refresh, refreshToken)
      );
   }

   async logout(refreshToken: string): Promise<void> {
      await this.http.send(this.paths.logout, {
         method: 'POST',
         form: new URLSearchParams({ refresh_token: refreshToken })
      });
   }

   async changePassword(
      accessToken: string,
      input: {
         oldPassword: string;
         newPassword: string;
         newPasswordConfirmation: string;
      }
   ): Promise<void> {
      await this.http.send(this.paths.changePassword, {
         method: 'POST',
         accessToken,
         body: {
            old_password: input.oldPassword,
            new_password: input.newPassword,
            new_password_confirmation: input.newPasswordConfirmation
         }
      });
   }

   async checkCredentials(
      accessToken: string,
      input: { username: string; password: string }
   ): Promise<void> {
      await this.http.send(this.paths.checkCredentials, {
         method: 'POST',
         accessToken,
         body: input
      });
   }

   /** The realm extension returns the project-scoped profile for this token. */
   profile(accessToken: string): Promise<Record<string, unknown>> {
      return this.http.data(this.paths.me, { method: 'GET', accessToken });
   }

   async profileResult(
      accessToken: string,
      policy?: PortalProfilePolicy
   ): Promise<{
      profile: Record<string, unknown>;
      identity: KeycloakIdentity;
   }> {
      const profile = await this.profile(accessToken);
      return {
         profile,
         identity: toKeycloakIdentity(profile, policy)
      };
   }

   /**
    * Every page and widget permission granted to at least one role of
    * `project` (Keycloak's public catalog, refreshed about every minute).
    */
   async permissionCatalog(project: string): Promise<PortalPermissionCatalog> {
      const catalog = await this.http.data(
         `${this.paths.permissionCatalog}?project=${encodeURIComponent(this.providerProject(project))}`,
         { method: 'GET' }
      );
      return {
         page: resourcePermissions(catalog, 'page'),
         widget: resourcePermissions(catalog, 'widget')
      };
   }

   private providerProject(portal: string): string {
      return this.projectMap.get(portal) ?? portal;
   }

   private post(
      path: string,
      body: Record<string, unknown>
   ): Promise<Record<string, unknown>> {
      return this.http.data(path, { method: 'POST', body });
   }
}
