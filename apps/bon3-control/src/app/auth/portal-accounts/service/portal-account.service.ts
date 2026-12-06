import { Injectable } from '@nestjs/common';
import {
   KeycloakAuthClient,
   KeycloakChallenge,
   KeycloakPasswordResetToken
} from '../../integration/keycloak/client/keycloak-auth.client';

@Injectable()
export class PortalAccountService {
   constructor(private readonly keycloak: KeycloakAuthClient) {}

   startRegistration(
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
      return this.keycloak.startRegistration(project, input);
   }

   verifyRegistration(challengeId: string, otp: string): Promise<void> {
      return this.keycloak.verifyRegistration(challengeId, otp);
   }

   resendRegistration(challengeId: string): Promise<void> {
      return this.keycloak.resendRegistration(challengeId);
   }

   startPasswordReset(
      project: string,
      input: { phone: string; nationalCode: string }
   ): Promise<KeycloakChallenge> {
      return this.keycloak.startPasswordReset(project, input);
   }

   verifyPasswordReset(
      challengeId: string,
      otp: string
   ): Promise<KeycloakPasswordResetToken> {
      return this.keycloak.verifyPasswordReset(challengeId, otp);
   }

   resendPasswordReset(challengeId: string): Promise<void> {
      return this.keycloak.resendPasswordReset(challengeId);
   }

   completePasswordReset(resetToken: string, password: string): Promise<void> {
      return this.keycloak.completePasswordReset(resetToken, password);
   }
}
