import type { ExecutionContext } from '@nestjs/common';
import { HttpException } from '@nestjs/common';
import type { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { AuthRateLimitGuard } from '../guard/auth-rate-limit.guard';

describe('AuthRateLimitGuard', () => {
   const cache = {
      consumeRateLimit: jest.fn()
   } as unknown as jest.Mocked<RedisJsonCacheService>;
   const response = { setHeader: jest.fn() };
   const request = {
      method: 'POST',
      path: '/api/auth/portal/start',
      ip: '127.0.0.1',
      body: { username: 'amin' }
   };
   const context = {
      switchToHttp: () => ({
         getRequest: () => request,
         getResponse: () => response
      })
   } as unknown as ExecutionContext;

   beforeEach(() => {
      jest.clearAllMocks();
      request.path = '/api/auth/portal/start';
   });

   it('normalizes the global API prefix and permits an available quota', async () => {
      cache.consumeRateLimit.mockResolvedValue({
         allowed: true,
         retryAfterSeconds: 60
      });
      const guard = new AuthRateLimitGuard(cache);
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(cache.consumeRateLimit).toHaveBeenCalledWith(
         expect.stringContaining('metabase:rate-limit:/auth/portal/start:'),
         20,
         60
      );
   });

   it('returns 429 and Retry-After after quota exhaustion', async () => {
      cache.consumeRateLimit.mockResolvedValue({
         allowed: false,
         retryAfterSeconds: 17
      });
      const guard = new AuthRateLimitGuard(cache);
      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
         HttpException
      );
      expect(response.setHeader).toHaveBeenCalledWith('Retry-After', '17');
   });

   it('rate limits biometric credential checks by username and IP', async () => {
      cache.consumeRateLimit.mockResolvedValue({
         allowed: true,
         retryAfterSeconds: 60
      });
      request.path = '/api/auth/portal/check-credentials';
      const guard = new AuthRateLimitGuard(cache);

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(cache.consumeRateLimit).toHaveBeenCalledWith(
         expect.stringContaining(
            'metabase:rate-limit:/auth/portal/check-credentials:'
         ),
         20,
         60
      );
   });
});
