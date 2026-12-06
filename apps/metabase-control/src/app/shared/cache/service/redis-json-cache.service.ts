import type { RateLimitResult } from '../types/redis-json-cache.service.types';
import {
   Injectable,
   Logger,
   OnApplicationShutdown,
   OnModuleInit
} from '@nestjs/common';
import { createClient, type RedisClientType } from 'redis';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';

@Injectable()
export class RedisJsonCacheService
   implements OnModuleInit, OnApplicationShutdown
{
   private readonly client: RedisClientType;
   private connecting: Promise<void> | null = null;

   constructor(private readonly logger: Logger) {
      const url = requiredEnvironmentVariable('REDIS_URL');
      this.client = createClient({
         url,
         socket: {
            connectTimeout: 2500,
            reconnectStrategy: retries => Math.min(100 * retries, 2000)
         }
      });
      this.client.on('error', error => {
         this.logger.error({
            event: 'redis_error',
            message: error instanceof Error ? error.message : String(error)
         });
      });
   }

   async onModuleInit(): Promise<void> {
      try {
         await this.ensureConnected();
      } catch (error) {
         // Readiness remains false. Development can still start so that routes
         // unrelated to cache remain debuggable; production probes keep it out
         // of service until Redis recovers.
         this.logger.warn({
            event: 'redis_initial_connection_failed',
            message: error instanceof Error ? error.message : String(error)
         });
      }
   }

   async onApplicationShutdown(): Promise<void> {
      if (this.client.isOpen) {
         try {
            await this.client.quit();
         } catch {
            this.client.destroy();
         }
      }
   }

   async isReady(): Promise<boolean> {
      try {
         await this.ensureConnected();
         return (await this.client.ping()) === 'PONG';
      } catch {
         return false;
      }
   }

   async get<T>(key: string): Promise<T | null> {
      await this.ensureConnected();
      const value = await this.client.get(key);
      return typeof value === 'string' ? (JSON.parse(value) as T) : null;
   }

   async set<T>(key: string, value: T, seconds: number): Promise<void> {
      await this.ensureConnected();
      await this.client.set(key, JSON.stringify(value), { EX: seconds });
   }

   async deletePrefix(prefix: string): Promise<void> {
      await this.ensureConnected();
      for await (const keys of this.client.scanIterator({
         MATCH: `${prefix}*`,
         COUNT: 100
      })) {
         if (keys.length > 0) await this.client.del(keys);
      }
   }

   async consumeRateLimit(
      key: string,
      limit: number,
      windowSeconds: number
   ): Promise<RateLimitResult> {
      await this.ensureConnected();
      const result = (await this.client.eval(
         "local count=redis.call('INCR',KEYS[1]); if count==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]); end; return {count,redis.call('TTL',KEYS[1])}",
         { keys: [key], arguments: [String(windowSeconds)] }
      )) as [number, number];
      const [count, ttl] = result;
      return {
         allowed: count <= limit,
         retryAfterSeconds: Math.max(ttl, 1)
      };
   }

   private async ensureConnected(): Promise<void> {
      if (!this.client.isReady) {
         if (this.connecting === null) {
            const connect = async (): Promise<void> => {
               if (!this.client.isOpen) await this.client.connect();
            };
            this.connecting = connect().finally(() => {
               this.connecting = null;
            });
         }
         await this.connecting;
      }
   }
}
