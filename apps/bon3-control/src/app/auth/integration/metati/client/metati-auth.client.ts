import type { MetatiChallenge } from '../types/metati-auth.client.types';
import {
   BadGatewayException,
   GatewayTimeoutException,
   HttpException,
   Injectable,
   ServiceUnavailableException
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { requiredEnvironmentVariable } from '../../../../../config/environment-variable';
import {
   currentClientForwardingHeaders,
   currentRequestId,
   currentRequestLanguage
} from '../../../../observability/request-context/middleware/request-context.middleware';
import { identityUpstreamException } from '../../helper/identity-upstream.exception';
import { readIdentityResponse } from '../../helper/read-identity-response';

@Injectable()
export class MetatiAuthClient {
   private readonly baseUrl = process.env.METATI_BASE_URL?.replace(/\/+$/, '');
   private readonly timeoutMs = Number(
      requiredEnvironmentVariable('KEYCLOAK_AUTH_TIMEOUT_MS')
   );

   async start(input: {
      childNationalCode: string;
      childBirthDate: string;
      parentPhoneNumber: string;
   }): Promise<MetatiChallenge> {
      const response = await this.request<Record<string, unknown>>('', {
         child_national_code: input.childNationalCode,
         child_birth_date: input.childBirthDate,
         parent_phone_number: input.parentPhoneNumber
      });
      const challengeId = response['challenge_id'];
      if (
         typeof challengeId !== 'string' ||
         !challengeId ||
         challengeId.length > 512
      )
         throw new BadGatewayException('metati_challenge_missing');
      return { challengeId, expiresIn: 120, otpLength: 5 };
   }

   verify(challengeId: string, otp: string): Promise<void> {
      return this.emptyRequest('/verify', {
         challenge_id: challengeId,
         otp
      });
   }

   resend(challengeId: string): Promise<void> {
      return this.emptyRequest('/resend', {
         challenge_id: challengeId
      });
   }

   complete(
      challengeId: string,
      input: {
         username: string;
         password: string;
         passwordConfirmation: string;
      }
   ): Promise<void> {
      return this.emptyRequest('/complete', {
         challenge_id: challengeId,
         username: input.username,
         password: input.password,
         password_confirmation: input.passwordConfirmation
      });
   }

   private async emptyRequest(
      path: string,
      body: Record<string, string>
   ): Promise<void> {
      await this.request<null>(path, body);
   }

   private async request<T>(path: string, body: unknown): Promise<T> {
      if (!this.baseUrl)
         throw new ServiceUnavailableException('metati_not_configured');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
         const response = await fetch(this.baseUrl + path, {
            method: 'POST',
            redirect: 'error',
            signal: controller.signal,
            headers: {
               ...currentClientForwardingHeaders(),
               accept: 'application/json',
               'content-type': 'application/json',
               'x-accept-language': currentRequestLanguage(),
               'x-request-id': currentRequestId() ?? randomUUID(),
               'x-metabase-client': 'control'
            },
            body: JSON.stringify(body)
         });
         if (!response.ok) {
            await response.body?.cancel();
            throw identityUpstreamException('metati', response);
         }
         const envelope = await readIdentityResponse(response, 'metati');
         if (envelope?.['success'] !== true || envelope['data'] === undefined)
            throw new BadGatewayException('metati_response_invalid');
         return envelope['data'] as T;
      } catch (error) {
         if (error instanceof HttpException) throw error;
         if (error instanceof Error && error.name === 'AbortError')
            throw new GatewayTimeoutException('metati_timeout');
         throw new BadGatewayException('metati_unavailable');
      } finally {
         clearTimeout(timer);
      }
   }
}
