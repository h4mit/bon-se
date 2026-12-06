const REQUIRED_RUNTIME_VARIABLES = [
   'METABASE_ENVIRONMENT',
   'METABASE_ADMIN_HOST',
   'METAPOD_BASE_URL',
   'METAPOD_AUTH_TIMEOUT_MS',
   'METABASE_ADMIN_PORT',
   'METABASE_ADMIN_PUBLIC_BASE_URL',
   'METABASE_ADMIN_ALLOWED_ORIGINS',
   'METABASE_TRUST_PROXY_HOPS',
   'METABASE_AUTH_SECRET',
   'METABASE_AUTH_ISSUER',
   'METABASE_AUTH_AUDIENCE',
   'METABASE_TOKEN_ENCRYPTION_KEY',
   'METADOC_BASE_URL',
   'METADOC_API_KEY',
   'METADOC_API_PREFIX',
   'METADOC_TIMEOUT_MS',
   'METADOC_MAX_READ_BYTES',
   'METADOC_MAX_UPLOAD_BYTES',
   'METADOC_MAX_METADATA_BYTES',
   'METABASE_PROXY_TIMEOUT_MS',
   'METABASE_PROXY_MAX_RESPONSE_BYTES',
   'METABASE_GATEWAY_SHARED_SECRET',
   'METABASE_CONTROL_ALLOWED_IPS',
   'METABASE_AUTH_RATE_LIMIT_MAX',
   'METABASE_AUTH_RATE_LIMIT_WINDOW_SECONDS',
   'MONGODB_HOSTS',
   'MONGODB_DB',
   'MONGODB_AUTH_SOURCE',
   'MONGODB_CONNECT_TIMEOUT_MS',
   'MONGODB_SERVER_SELECTION_TIMEOUT_MS',
   'MONGODB_MAX_POOL_SIZE',
   'MONGODB_MIN_POOL_SIZE',
   'REDIS_URL',
   'SERVICE_MENU_CACHE_TTL_SECONDS'
] as const;

export function validateProductionEnvironment(): void {
   const missing = REQUIRED_RUNTIME_VARIABLES.filter(
      name => !process.env[name]?.trim()
   );
   if (missing.length > 0) {
      throw new Error(
         `Missing required environment variables: ${missing.join(', ')}`
      );
   }
   const deploymentEnvironment = requiredEnvironmentVariable(
      'METABASE_ENVIRONMENT'
   );
   if (
      !['development', 'stage', 'production'].includes(deploymentEnvironment)
   ) {
      throw new Error(
         'METABASE_ENVIRONMENT must be development, stage, or production'
      );
   }
   const optimizedRuntime = process.env.NODE_ENV === 'production';
   if ((deploymentEnvironment !== 'development') !== optimizedRuntime) {
      throw new Error(
         'NODE_ENV must be production for stage/production and non-production for development'
      );
   }

   validateConfiguredHttpUrl('METADOC_BASE_URL');
   validateConfiguredHttpUrl('METAPOD_BASE_URL');

   const metadocPrefix = requiredEnvironmentVariable('METADOC_API_PREFIX');
   if (!/^\/[A-Za-z0-9._~/-]+$/.test(metadocPrefix)) {
      throw new Error('METADOC_API_PREFIX must be an absolute URL path');
   }
   validateConfiguredPositiveIntegers();

   if (deploymentEnvironment !== 'development') {
      if (requiredEnvironmentVariable('METABASE_AUTH_SECRET').length < 32) {
         throw new Error(
            'METABASE_AUTH_SECRET must contain at least 32 characters'
         );
      }
      if (
         requiredEnvironmentVariable('METABASE_GATEWAY_SHARED_SECRET').length <
         32
      ) {
         throw new Error(
            'METABASE_GATEWAY_SHARED_SECRET must contain at least 32 characters'
         );
      }
      if (requiredEnvironmentVariable('METADOC_API_KEY').length < 16) {
         throw new Error('METADOC_API_KEY must contain at least 16 characters');
      }
      const encryptionKey = Buffer.from(
         requiredEnvironmentVariable('METABASE_TOKEN_ENCRYPTION_KEY'),
         'base64'
      );
      if (encryptionKey.length !== 32) {
         throw new Error(
            'METABASE_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key'
         );
      }
      if (
         deploymentEnvironment === 'production' &&
         process.env.SWAGGER_ENABLED === 'true'
      ) {
         throw new Error('SWAGGER_ENABLED cannot be enabled in production');
      }
      const trustedProxyHops = Number(
         requiredEnvironmentVariable('METABASE_TRUST_PROXY_HOPS')
      );
      if (!Number.isInteger(trustedProxyHops) || trustedProxyHops < 1) {
         throw new Error(
            'METABASE_TRUST_PROXY_HOPS must be a positive integer in stage or production'
         );
      }

      const origins = requiredEnvironmentVariable(
         'METABASE_ADMIN_ALLOWED_ORIGINS'
      );
      if (origins.split(',').some(origin => origin.trim() === '*')) {
         throw new Error(
            'METABASE_ADMIN_ALLOWED_ORIGINS cannot contain * in stage or production'
         );
      }
      for (const origin of origins.split(',').map(value => value.trim())) {
         try {
            const url = new URL(origin);
            if (!['http:', 'https:', 'capacitor:'].includes(url.protocol)) {
               throw new Error('unsupported protocol');
            }
         } catch {
            throw new Error(
               'METABASE_ADMIN_ALLOWED_ORIGINS must contain valid origins'
            );
         }
      }

      const minPool = Number(
         requiredEnvironmentVariable('MONGODB_MIN_POOL_SIZE')
      );
      const maxPool = Number(
         requiredEnvironmentVariable('MONGODB_MAX_POOL_SIZE')
      );
      if (minPool > maxPool) {
         throw new Error(
            'MONGODB_MIN_POOL_SIZE cannot exceed MONGODB_MAX_POOL_SIZE'
         );
      }
   }
}

function validateConfiguredHttpUrl(
   name: 'METADOC_BASE_URL' | 'METAPOD_BASE_URL'
): void {
   const value = process.env[name]?.trim();
   if (value) {
      let url: URL;
      try {
         url = new URL(value);
      } catch {
         throw new Error(`${name} must be a valid URL`);
      }
      if (!['http:', 'https:'].includes(url.protocol)) {
         throw new Error(`${name} must use the http or https protocol`);
      }
   }
}

function validateConfiguredPositiveIntegers(): void {
   for (const name of [
      'METAPOD_AUTH_TIMEOUT_MS',
      'METADOC_TIMEOUT_MS',
      'METADOC_MAX_READ_BYTES',
      'METADOC_MAX_UPLOAD_BYTES',
      'METADOC_MAX_METADATA_BYTES',
      'METABASE_PROXY_TIMEOUT_MS',
      'METABASE_PROXY_MAX_RESPONSE_BYTES',
      'METABASE_AUTH_RATE_LIMIT_MAX',
      'METABASE_AUTH_RATE_LIMIT_WINDOW_SECONDS',
      'MONGODB_CONNECT_TIMEOUT_MS',
      'MONGODB_SERVER_SELECTION_TIMEOUT_MS',
      'MONGODB_MAX_POOL_SIZE',
      'MONGODB_MIN_POOL_SIZE'
   ] as const) {
      const raw = process.env[name];
      if (raw === undefined) continue;
      const value = Number(raw);
      if (!Number.isInteger(value) || value <= 0) {
         throw new Error(`${name} must be a positive integer`);
      }
   }
}
import { requiredEnvironmentVariable } from './environment-variable';
