import { Injectable } from '@nestjs/common';
import type {
   MetapodIdentity,
   MetapodTokenSet,
   PortalPermissionCatalog,
   PortalProfilePolicy
} from '@bon3/control-contracts';
import { metapodProjectMap } from '../../../../../config/metapod-project-map';
import { resourcePermissions } from '../helper/metapod-permissions';
import { metapodEndpoints } from '../helper/metapod-endpoints';
import { MetapodHttpClient } from './metapod-http.client';
import { toMetapodIdentity } from '../mapper/metapod-identity.mapper';
import {
   toChallenge,
   toLoginVerification,
   toResetToken,
   toTokenSet,
   toUsernameChallenge
} from '../helper/metapod-payload';
import type {
   MetapodChallenge,
   MetapodLoginVerification,
   MetapodPasswordResetToken,
   MetapodUsernameChallenge
} from '../types/metapod-payload.types';

export type {
   MetapodChallenge,
   MetapodLoginVerification,
   MetapodPasswordResetToken
};

/**
 * Metapod's authentication API: login and registration OTP flows, password
 * reset, the forced first password, token refresh/logout and the user profile. Only `changePassword`
 * and profile calls carry the user's access token; the others rely on the
 * request context (or no token at all).
 */
@Injectable()
export class MetapodAuthClient {
   private readonly paths = metapodEndpoints();
   private readonly projectMap = metapodProjectMap();

   constructor(private readonly http: MetapodHttpClient) {}

   async forgotUsername(
      project: string,
      phone: string
   ): Promise<MetapodUsernameChallenge> {
      return toUsernameChallenge(
         await this.http.data(this.paths.usernameForgot, {
            method: 'POST',
            anonymous: true,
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
         anonymous: true,
         body: { challenge_id: challengeId, otp, username }
      });
   }

   async startLogin(
      project: string,
      input: { username: string; password: string }
   ): Promise<MetapodChallenge> {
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
   ): Promise<MetapodLoginVerification> {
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
   ): Promise<MetapodChallenge> {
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
   ): Promise<MetapodChallenge> {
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
   ): Promise<MetapodPasswordResetToken> {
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
         anonymous: true,
         body: { password_change_token: passwordChangeToken, password }
      });
   }

   async refresh(refreshToken: string): Promise<MetapodTokenSet> {
      return toTokenSet(
         await this.post(this.paths.refresh, { refresh_token: refreshToken })
      );
   }

   async logout(refreshToken: string): Promise<void> {
      await this.http.send(this.paths.logout, {
         method: 'POST',
         body: { refresh_token: refreshToken }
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

   /** The raw profile from `/me`, or from the portal policy's endpoint. */
   profile(
      accessToken: string,
      endpointPath: string = this.paths.me
   ): Promise<Record<string, unknown>> {
      return this.http.data(endpointPath, { method: 'GET', accessToken });
   }

   async profileResult(
      accessToken: string,
      policy?: PortalProfilePolicy
   ): Promise<{ profile: Record<string, unknown>; identity: MetapodIdentity }> {
      const profile = await this.profile(accessToken, policy?.endpointPath);
      return {
         profile,
         identity: toMetapodIdentity(profile, accessToken, policy)
      };
   }

   /**
    * Every page and widget permission granted to at least one role of
    * `project` (Metapod's public catalog, refreshed about every minute).
    */
   async permissionCatalog(project: string): Promise<PortalPermissionCatalog> {
      const catalog = await this.http.data(
         `${this.paths.permissionCatalog}?project=${encodeURIComponent(this.providerProject(project))}`,
         { method: 'GET', anonymous: true }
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
