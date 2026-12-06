import type { HealthResponse } from './types/health.controller.types';
import { Controller, Get } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { InjectConnection } from '@nestjs/mongoose';
import { type Connection } from 'mongoose';
import { Public } from '../../auth/access/decorator/public.decorator';
import { ApplicationError } from '../../shared/errors/application-error';
import { RedisJsonCacheService } from '../../shared/cache/service/redis-json-cache.service';

@Public()
@ApiTags('Operations / Health')
@Controller()
export class HealthController {
   constructor(
      @InjectConnection() private readonly connection: Connection,
      private readonly redis: RedisJsonCacheService
   ) {}

   @Get('healthz')
   @ApiResponse({
      status: 200,
      schema: { example: { success: true, data: { status: 'ok' } } }
   })
   live(): HealthResponse {
      return { status: 'ok' };
   }

   @Get('readyz')
   @ApiResponse({
      status: 200,
      schema: {
         example: {
            success: true,
            data: { status: 'ok', dependencies: { mongodb: 'ok', redis: 'ok' } }
         }
      }
   })
   async ready(): Promise<HealthResponse> {
      const mongoReady = this.connection.readyState === 1;
      const redisReady = await this.redis.isReady();
      if (!mongoReady || !redisReady) {
         throw new ApplicationError('service_unavailable', 'unavailable');
      }
      return { status: 'ok', dependencies: { mongodb: 'ok', redis: 'ok' } };
   }
}
