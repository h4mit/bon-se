import { validateProductionEnvironment } from './validate-production-environment';

describe('validateProductionEnvironment', () => {
   const original = { ...process.env };

   beforeEach(() => {
      process.env = {
         ...original,
         NODE_ENV: 'production',
         BON3_ENVIRONMENT: 'production',
         BON3_ADMIN_HOST: '0.0.0.0',
         BON3_ADMIN_PORT: '4301',
         BON3_ADMIN_PUBLIC_BASE_URL: 'https://api.example.com',
         KEYCLOAK_ISSUER_URL: 'https://keycloak.internal/realms/portal',
         KEYCLOAK_CLIENT_ID: 'bon3-bff',
         KEYCLOAK_CLIENT_SECRET: 'test-only-confidential-client-secret',
         KEYCLOAK_AUTH_TIMEOUT_MS: '10000',
         BON3_KEYCLOAK_PROJECT_MAP: '{}',
         S3_ENDPOINT: 'https://s3.internal',
         S3_REGION: 'us-east-1',
         S3_BUCKET: 'bon3-assets',
         S3_ACCESS_KEY_ID: 'test-storage',
         S3_SECRET_ACCESS_KEY: 'storage-secret-for-tests-1234567',
         S3_TIMEOUT_MS: '300000',
         S3_MAX_READ_BYTES: '31457280',
         S3_MAX_UPLOAD_BYTES: '31457280',
         BON3_ADMIN_ALLOWED_ORIGINS: 'https://app.example.com',
         BON3_TRUST_PROXY_HOPS: '1',
         BON3_AUTH_SECRET: 'a'.repeat(32),
         BON3_AUTH_ISSUER: 'bon3-control',
         BON3_AUTH_AUDIENCE: 'bon3-applications',
         BON3_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
         BON3_PROXY_TIMEOUT_MS: '10000',
         BON3_PROXY_MAX_RESPONSE_BYTES: '10485760',
         BON3_GATEWAY_SHARED_SECRET: 'b'.repeat(32),
         BON3_CONTROL_ALLOWED_IPS: '10.0.0.0/8',
         BON3_AUTH_RATE_LIMIT_MAX: '20',
         BON3_AUTH_RATE_LIMIT_WINDOW_SECONDS: '60',
         MONGODB_HOSTS: 'mongo.internal:27017',
         MONGODB_DB: 'bon3_control',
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

   it.each(['', 'not-json', '[]', 'null', '{"bon3":42}', '{"ABC":"provider"}'])(
      'rejects malformed Keycloak project mapping %s',
      value => {
         process.env.BON3_KEYCLOAK_PROJECT_MAP = value;
         expect(() => validateProductionEnvironment()).toThrow(
            'BON3_KEYCLOAK_PROJECT_MAP must be a JSON object'
         );
      }
   );

   it.each(['BON3_ENVIRONMENT', 'BON3_ADMIN_HOST'])(
      'never guesses %s',
      name => {
         delete process.env[name];
         expect(() => validateProductionEnvironment()).toThrow(name);
      }
   );

   it('applies the same fail-fast validation to stage', () => {
      process.env.BON3_ENVIRONMENT = 'stage';
      delete process.env.KEYCLOAK_ISSUER_URL;
      expect(() => validateProductionEnvironment()).toThrow(
         'KEYCLOAK_ISSUER_URL'
      );
   });

   it('requires the same runtime configuration in development', () => {
      process.env.BON3_ENVIRONMENT = 'development';
      process.env.NODE_ENV = 'development';
      delete process.env.KEYCLOAK_ISSUER_URL;
      expect(() => validateProductionEnvironment()).toThrow(
         'KEYCLOAK_ISSUER_URL'
      );
   });

   it('rejects a configured development dependency URL without a protocol', () => {
      process.env.BON3_ENVIRONMENT = 'development';
      process.env.NODE_ENV = 'development';
      process.env.S3_ENDPOINT = '192.168.34.252:8000';
      expect(() => validateProductionEnvironment()).toThrow(
         'S3_ENDPOINT must be a valid URL'
      );
   });

   it('rejects a development label on an optimized runtime', () => {
      process.env.BON3_ENVIRONMENT = 'development';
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

   it('rejects unauthenticated TLS for provider credentials in production', () => {
      process.env.BON3_UPSTREAM_TLS_INSECURE = 'true';
      expect(() => validateProductionEnvironment()).toThrow(
         'BON3_UPSTREAM_TLS_INSECURE'
      );
   });

   it('requires a distributed cache endpoint', () => {
      delete process.env.REDIS_URL;
      expect(() => validateProductionEnvironment()).toThrow('REDIS_URL');
   });

   it('requires an S3 secret key outside development', () => {
      delete process.env.S3_SECRET_ACCESS_KEY;
      expect(() => validateProductionEnvironment()).toThrow(
         'S3_SECRET_ACCESS_KEY'
      );
   });

   it.each(['S3_ENDPOINT', 'KEYCLOAK_ISSUER_URL', 'METATI_BASE_URL'])(
      'requires TLS for %s outside development',
      name => {
         process.env[name] = 'http://internal.example/realms/portal';
         expect(() => validateProductionEnvironment()).toThrow(name);
      }
   );

   it('requires the issuer of a specific Keycloak realm', () => {
      process.env.KEYCLOAK_ISSUER_URL = 'https://id.example';
      expect(() => validateProductionEnvironment()).toThrow(
         'KEYCLOAK_ISSUER_URL'
      );
   });
});
