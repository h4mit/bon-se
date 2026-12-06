import { validateProductionEnvironment } from './validate-production-environment';

describe('validateProductionEnvironment', () => {
   const original = { ...process.env };

   beforeEach(() => {
      process.env = {
         ...original,
         NODE_ENV: 'production',
         METABASE_ENVIRONMENT: 'production',
         METABASE_ADMIN_HOST: '0.0.0.0',
         METABASE_ADMIN_PORT: '4301',
         METABASE_ADMIN_PUBLIC_BASE_URL: 'https://api.example.com',
         METAPOD_BASE_URL: 'https://metapod.internal',
         METAPOD_AUTH_TIMEOUT_MS: '10000',
         METADOC_BASE_URL: 'https://metadoc.internal',
         METADOC_API_KEY: 'metadoc-test-key-with-safe-length',
         METADOC_API_PREFIX: '/v1',
         METADOC_TIMEOUT_MS: '300000',
         METADOC_MAX_READ_BYTES: '31457280',
         METADOC_MAX_UPLOAD_BYTES: '31457280',
         METADOC_MAX_METADATA_BYTES: '65536',
         METABASE_ADMIN_ALLOWED_ORIGINS: 'https://app.example.com',
         METABASE_TRUST_PROXY_HOPS: '1',
         METABASE_AUTH_SECRET: 'a'.repeat(32),
         METABASE_AUTH_ISSUER: 'metabase-control',
         METABASE_AUTH_AUDIENCE: 'metabase-applications',
         METABASE_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
         METABASE_PROXY_TIMEOUT_MS: '10000',
         METABASE_PROXY_MAX_RESPONSE_BYTES: '10485760',
         METABASE_GATEWAY_SHARED_SECRET: 'b'.repeat(32),
         METABASE_CONTROL_ALLOWED_IPS: '10.0.0.0/8',
         METABASE_AUTH_RATE_LIMIT_MAX: '20',
         METABASE_AUTH_RATE_LIMIT_WINDOW_SECONDS: '60',
         MONGODB_HOSTS: 'mongo.internal:27017',
         MONGODB_DB: 'metabase_control',
         MONGODB_AUTH_SOURCE: 'admin',
         MONGODB_CONNECT_TIMEOUT_MS: '5000',
         MONGODB_SERVER_SELECTION_TIMEOUT_MS: '5000',
         MONGODB_MAX_POOL_SIZE: '20',
         MONGODB_MIN_POOL_SIZE: '1',
         REDIS_URL: 'redis://redis.internal:6379',
         SERVICE_MENU_CACHE_TTL_SECONDS: '120'
      };
   });

   afterAll(() => {
      process.env = original;
   });

   it('accepts a complete production configuration', () => {
      expect(() => validateProductionEnvironment()).not.toThrow();
   });

   it.each(['METABASE_ENVIRONMENT', 'METABASE_ADMIN_HOST'])(
      'never guesses %s',
      name => {
         delete process.env[name];
         expect(() => validateProductionEnvironment()).toThrow(name);
      }
   );

   it('applies the same fail-fast validation to stage', () => {
      process.env.METABASE_ENVIRONMENT = 'stage';
      delete process.env.METAPOD_BASE_URL;
      expect(() => validateProductionEnvironment()).toThrow('METAPOD_BASE_URL');
   });

   it('requires the same runtime configuration in development', () => {
      process.env.METABASE_ENVIRONMENT = 'development';
      process.env.NODE_ENV = 'development';
      delete process.env.METAPOD_BASE_URL;
      expect(() => validateProductionEnvironment()).toThrow('METAPOD_BASE_URL');
   });

   it('rejects a configured development dependency URL without a protocol', () => {
      process.env.METABASE_ENVIRONMENT = 'development';
      process.env.NODE_ENV = 'development';
      process.env.METADOC_BASE_URL = '192.168.34.252:8000';
      expect(() => validateProductionEnvironment()).toThrow(
         'METADOC_BASE_URL must be a valid URL'
      );
   });

   it('rejects a development label on an optimized runtime', () => {
      process.env.METABASE_ENVIRONMENT = 'development';
      expect(() => validateProductionEnvironment()).toThrow(
         'NODE_ENV must be production'
      );
   });

   it('rejects Swagger in production', () => {
      process.env.SWAGGER_ENABLED = 'true';
      expect(() => validateProductionEnvironment()).toThrow(
         'SWAGGER_ENABLED cannot be enabled in production'
      );
   });

   it('requires a distributed cache endpoint', () => {
      delete process.env.REDIS_URL;
      expect(() => validateProductionEnvironment()).toThrow('REDIS_URL');
   });

   it('requires a Metadoc API key outside development', () => {
      delete process.env.METADOC_API_KEY;
      expect(() => validateProductionEnvironment()).toThrow('METADOC_API_KEY');
   });

   it('rejects an invalid Metadoc API prefix', () => {
      process.env.METADOC_API_PREFIX = 'https://unexpected.example/v1';
      expect(() => validateProductionEnvironment()).toThrow(
         'METADOC_API_PREFIX must be an absolute URL path'
      );
   });
});
