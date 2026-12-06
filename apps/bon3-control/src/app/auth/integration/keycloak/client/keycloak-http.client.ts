import {
   BadGatewayException,
   GatewayTimeoutException,
   HttpException,
   Injectable,
   UnauthorizedException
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
import type { KeycloakRequest } from '../types/keycloak-http.client.types';

@Injectable()
export class KeycloakHttpClient {
   private readonly issuer = requiredEnvironmentVariable(
      'KEYCLOAK_ISSUER_URL'
   ).replace(/\/+$/, '');
   private readonly timeoutMs = Number(
      requiredEnvironmentVariable('KEYCLOAK_AUTH_TIMEOUT_MS')
   );
   private readonly authorization = `Basic ${Buffer.from(
      `${requiredEnvironmentVariable('KEYCLOAK_CLIENT_ID')}:${requiredEnvironmentVariable('KEYCLOAK_CLIENT_SECRET')}`,
      'utf8'
   ).toString('base64')}`;

   async send(path: string, request: KeycloakRequest): Promise<void> {
      const result = await this.request(path, request);
      if (result && result['success'] !== true) {
         throw new BadGatewayException('keycloak_response_invalid');
      }
   }

   async data(
      path: string,
      request: KeycloakRequest
   ): Promise<Record<string, unknown>> {
      const result = await this.request(path, request);
      const data = result?.['data'];
      if (
         result?.['success'] !== true ||
         !data ||
         typeof data !== 'object' ||
         Array.isArray(data)
      ) {
         throw new BadGatewayException('keycloak_response_invalid');
      }
      return data as Record<string, unknown>;
   }

   async token(
      path: string,
      refreshToken: string
   ): Promise<Record<string, unknown>> {
      const tokens = await this.request(path, {
         method: 'POST',
         form: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: refreshToken
         })
      });
      if (!tokens) throw new BadGatewayException('keycloak_response_invalid');
      return tokens;
   }

   private async request(
      path: string,
      request: KeycloakRequest
   ): Promise<Record<string, unknown> | null> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
         const response = await fetch(this.issuer + path, {
            method: request.method,
            redirect: 'error',
            signal: controller.signal,
            headers: {
               ...currentClientForwardingHeaders(),
               accept: 'application/json',
               authorization: this.authorization,
               'x-accept-language': currentRequestLanguage(),
               'x-request-id': currentRequestId() ?? randomUUID(),
               ...(request.accessToken
                  ? { 'x-bon3-access-token': request.accessToken }
                  : {}),
               ...(request.form
                  ? { 'content-type': 'application/x-www-form-urlencoded' }
                  : request.body
                    ? { 'content-type': 'application/json' }
                    : {})
            },
            body:
               request.form ??
               (request.body ? JSON.stringify(request.body) : undefined)
         });
         if (!response.ok) {
            if (
               response.status === 400 &&
               request.form?.get('grant_type') === 'refresh_token'
            ) {
               const failure = await readIdentityResponse(response, 'keycloak');
               if (failure?.['error'] === 'invalid_grant')
                  throw new UnauthorizedException('invalid_session');
            } else {
               await response.body?.cancel();
            }
            throw identityUpstreamException('keycloak', response);
         }
         return await readIdentityResponse(response, 'keycloak');
      } catch (error) {
         if (error instanceof HttpException) throw error;
         if (
            controller.signal.aborted ||
            (error instanceof Error && error.name === 'AbortError')
         ) {
            throw new GatewayTimeoutException('keycloak_timeout');
         }
         throw new BadGatewayException('keycloak_unavailable');
      } finally {
         clearTimeout(timer);
      }
   }
}
