import type {
   MetapodRequest,
   MetapodEnvelope
} from '../types/metapod-http.client.types';
import {
   BadGatewayException,
   GatewayTimeoutException,
   HttpException,
   Injectable,
   InternalServerErrorException
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { requiredEnvironmentVariable } from '../../../../../config/environment-variable';
import {
   currentClientForwardingHeaders,
   currentMetapodToken,
   currentRequestId,
   currentRequestLanguage
} from '../../../../observability/request-context/middleware/request-context.middleware';
import { metapodUpstreamException } from '../exception/metapod-upstream.exception';

/**
 * Transport to Metapod: forwards the client identity, language and request
 * id, enforces a timeout, and maps failures to gateway errors while keeping
 * Metapod's own safe HTTP errors (rate limits, auth messages).
 */
@Injectable()
export class MetapodHttpClient {
   private readonly baseUrl = requiredEnvironmentVariable('METAPOD_BASE_URL');
   private readonly timeoutMs = Number(
      requiredEnvironmentVariable('METAPOD_AUTH_TIMEOUT_MS')
   );

   /** Sends a request and ignores the response body. */
   async send(path: string, request: MetapodRequest): Promise<void> {
      await this.request(path, request);
   }

   /** Sends a request and unwraps Metapod's `{ success, data }` envelope. */
   async data(
      path: string,
      request: MetapodRequest
   ): Promise<Record<string, unknown>> {
      const response = await this.request<
         MetapodEnvelope<Record<string, unknown>>
      >(path, request);
      if (!response?.success || response.data === undefined)
         throw new BadGatewayException('metapod_response_invalid');
      return response.data;
   }

   private async request<T>(path: string, request: MetapodRequest): Promise<T> {
      if (!this.baseUrl)
         throw new InternalServerErrorException('metapod_not_configured');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const token = request.anonymous
         ? undefined
         : (request.accessToken ?? currentMetapodToken());
      try {
         const response = await fetch(this.url(path), {
            method: request.method,
            signal: controller.signal,
            headers: {
               ...currentClientForwardingHeaders(),
               accept: 'application/json',
               'x-accept-language': currentRequestLanguage(),
               'x-request-id': currentRequestId() ?? randomUUID(),
               'x-metabase-client': 'control',
               ...(request.body ? { 'content-type': 'application/json' } : {}),
               ...(token ? { authorization: `Bearer ${token}` } : {})
            },
            body: request.body ? JSON.stringify(request.body) : undefined
         });
         if (!response.ok) throw await metapodUpstreamException(response);
         return (await response.json()) as T;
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
