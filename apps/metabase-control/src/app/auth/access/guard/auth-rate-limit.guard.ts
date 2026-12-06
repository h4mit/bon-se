import { createHash } from 'node:crypto';
import {
   CanActivate,
   ExecutionContext,
   HttpException,
   HttpStatus,
   Injectable,
   ServiceUnavailableException
} from '@nestjs/common';
import { Request, Response } from 'express';
import { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';

const SENSITIVE_AUTH_PATHS = new Set([
   '/auth/control/setup',
   '/auth/control/login',
   '/auth/portal/start',
   '/auth/portal/resend-otp',
   '/auth/portal/verify-otp',
   '/auth/portal/first-password',
   '/auth/portal/refresh',
   '/auth/portal/change-password',
   '/auth/portal/check-credentials',
   '/auth/portal/register',
   '/auth/portal/register/resend',
   '/auth/portal/register/verify',
   '/auth/portal/password-reset/start',
   '/auth/portal/username/forgot',
   '/auth/portal/username/forgot/verify',
   '/auth/portal/password-reset/resend',
   '/auth/portal/password-reset/verify',
   '/auth/portal/password-reset/complete',
   '/auth/logout'
]);

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
   constructor(private readonly cache: RedisJsonCacheService) {}

   async canActivate(context: ExecutionContext): Promise<boolean> {
      const http = context.switchToHttp();
      const req = http.getRequest<Request>();
      const path = req.path.replace(/^\/api(?=\/)/, '');
      if (req.method !== 'POST' || !SENSITIVE_AUTH_PATHS.has(path)) {
         return true;
      }

      const limit = this.positiveInteger(
         requiredEnvironmentVariable('METABASE_AUTH_RATE_LIMIT_MAX')
      );
      const windowSeconds = this.positiveInteger(
         requiredEnvironmentVariable('METABASE_AUTH_RATE_LIMIT_WINDOW_SECONDS')
      );
      const body = req.body as
         { username?: unknown; phone?: unknown } | undefined;
      const principal =
         path === '/auth/portal/username/forgot/verify'
            ? '' // Changing the requested username must not reset the OTP attempt quota.
            : typeof body?.username === 'string'
              ? body.username
              : typeof body?.phone === 'string'
                ? body.phone
                : '';
      const identity = createHash('sha256')
         .update(`${req.ip}|${principal}`)
         .digest('hex');
      try {
         const result = await this.cache.consumeRateLimit(
            `metabase:rate-limit:${path}:${identity}`,
            limit,
            windowSeconds
         );
         if (result.allowed) return true;
         http
            .getResponse<Response>()
            .setHeader('Retry-After', String(result.retryAfterSeconds));
         throw new HttpException(
            { code: 'auth_rate_limited' },
            HttpStatus.TOO_MANY_REQUESTS
         );
      } catch (error) {
         if (error instanceof HttpException) throw error;
         if (process.env.NODE_ENV !== 'production') return true;
         throw new ServiceUnavailableException('rate_limit_unavailable');
      }
   }

   private positiveInteger(value: string): number {
      const parsed = Number(value);
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
      throw new Error('invalid_auth_rate_limit_environment_variable');
   }
}
