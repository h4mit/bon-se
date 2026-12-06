import { Injectable } from '@nestjs/common';
import { MetatiAuthClient } from '../../integration/metati/client/metati-auth.client';
import type { MetatiChallenge } from '../../integration/metati/types/metati-auth.client.types';

@Injectable()
export class PartnerRegistrationService {
   constructor(private readonly client: MetatiAuthClient) {}

   start(input: {
      childNationalCode: string;
      childBirthDate: string;
      parentPhoneNumber: string;
   }): Promise<MetatiChallenge> {
      return this.client.start(input);
   }

   verify(challengeId: string, otp: string): Promise<void> {
      return this.client.verify(challengeId, otp);
   }

   resend(challengeId: string): Promise<void> {
      return this.client.resend(challengeId);
   }

   complete(
      challengeId: string,
      input: {
         username: string;
         password: string;
         passwordConfirmation: string;
      }
   ): Promise<void> {
      return this.client.complete(challengeId, input);
   }
}
