import { Injectable } from '@nestjs/common';
import {
   MetapodAuthClient,
   MetapodChallenge,
   MetapodPasswordResetToken
} from '../../integration/metapod/client/metapod-auth.client';

@Injectable()
export class PortalAccountService {
   constructor(private readonly metapod: MetapodAuthClient) {}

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
   ): Promise<MetapodChallenge> {
      return this.metapod.startRegistration(project, input);
   }

   verifyRegistration(challengeId: string, otp: string): Promise<void> {
      return this.metapod.verifyRegistration(challengeId, otp);
   }

   resendRegistration(challengeId: string): Promise<void> {
      return this.metapod.resendRegistration(challengeId);
   }

   startPasswordReset(
      project: string,
      input: { phone: string; nationalCode: string }
   ): Promise<MetapodChallenge> {
      return this.metapod.startPasswordReset(project, input);
   }

   verifyPasswordReset(
      challengeId: string,
      otp: string
   ): Promise<MetapodPasswordResetToken> {
      return this.metapod.verifyPasswordReset(challengeId, otp);
   }

   resendPasswordReset(challengeId: string): Promise<void> {
      return this.metapod.resendPasswordReset(challengeId);
   }

   completePasswordReset(resetToken: string, password: string): Promise<void> {
      return this.metapod.completePasswordReset(resetToken, password);
   }
}
