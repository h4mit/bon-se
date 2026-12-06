import type {
   MetapodEnvelope,
   MetatiChallenge
} from '../types/metati-auth.client.types';
import {
   BadGatewayException,
   GatewayTimeoutException,
   HttpException,
   Injectable
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { requiredEnvironmentVariable } from '../../../../../config/environment-variable';
import {
   currentClientForwardingHeaders,
   currentRequestId,
   currentRequestLanguage
} from '../../../../observability/request-context/middleware/request-context.middleware';
import { metapodUpstreamException } from '../../metapod/exception/metapod-upstream.exception';

@Injectable()
export class MetatiAuthClient {
   private readonly baseUrl = requiredEnvironmentVariable('METAPOD_BASE_URL');
   private readonly timeoutMs = Number(
      requiredEnvironmentVariable('METAPOD_AUTH_TIMEOUT_MS')
   );
   private readonly registerPath = '/api/metapod/v1/metati/register';

   async start(input: {
      childNationalCode: string;
      childBirthDate: string;
      parentPhoneNumber: string;
   }): Promise<MetatiChallenge> {
      const response = await this.request<Record<string, unknown>>(
         this.registerPath,
         {
            child_national_code: input.childNationalCode,
            child_birth_date: input.childBirthDate,
            parent_phone_number: input.parentPhoneNumber
         }
      );
      const challengeId = response['challenge_id'];
      if (
         typeof challengeId !== 'string' ||
         !challengeId ||
         challengeId.length > 512
      )
         throw new BadGatewayException('metapod_challenge_missing');
      return { challengeId, expiresIn: 120, otpLength: 5 };
   }

   verify(challengeId: string, otp: string): Promise<void> {
      return this.emptyRequest(`${this.registerPath}/verify`, {
         challenge_id: challengeId,
         otp
      });
   }

   resend(challengeId: string): Promise<void> {
      return this.emptyRequest(`${this.registerPath}/resend`, {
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
      return this.emptyRequest(`${this.registerPath}/complete`, {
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
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
         const response = await fetch(this.url(path), {
            method: 'POST',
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
         if (!response.ok) throw await metapodUpstreamException(response);
         const envelope = (await response.json()) as MetapodEnvelope<T>;
         if (!envelope?.success || envelope.data === undefined)
            throw new BadGatewayException('metapod_response_invalid');
         return envelope.data;
      } catch (error) {
         if (error instanceof HttpException) throw error;
         if (error instanceof Error && error.name === 'AbortError')
            throw new GatewayTimeoutException('metapod_timeout');
         throw new BadGatewayException('metapod_unavailable');
      } finally {
         clearTimeout(timer);
      }
   }

   private url(path: string): string {
      return `${this.baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
   }
}
