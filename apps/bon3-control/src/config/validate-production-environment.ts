import { requiredEnvironmentVariable } from './environment-variable';
import { keycloakProjectMap } from './keycloak-project-map';
import requiredRuntimeVariables from './required-runtime-variables.json';

export function validateProductionEnvironment(): void {
   const missing = requiredRuntimeVariables.filter(
      name => !process.env[name]?.trim()
   );
   if (missing.length > 0) {
      throw new Error(
         `Missing required environment variables: ${missing.join(', ')}`
      );
   }
   const deploymentEnvironment =
      requiredEnvironmentVariable('BON3_ENVIRONMENT');
   if (
      !['development', 'stage', 'production'].includes(deploymentEnvironment)
   ) {
      throw new Error(
         'BON3_ENVIRONMENT must be development, stage, or production'
      );
   }
   const optimizedRuntime = process.env.NODE_ENV === 'production';
   if ((deploymentEnvironment !== 'development') !== optimizedRuntime) {
      throw new Error(
         'NODE_ENV must be production for stage/production and non-production for development'
      );
   }

   validateConfiguredHttpUrl('S3_ENDPOINT', optimizedRuntime);
   validateConfiguredHttpUrl('KEYCLOAK_ISSUER_URL', optimizedRuntime);
   validateConfiguredHttpUrl('METATI_BASE_URL', optimizedRuntime);
   const issuer = new URL(requiredEnvironmentVariable('KEYCLOAK_ISSUER_URL'));
   if (!/\/realms\/[a-zA-Z0-9._-]+\/?$/.test(issuer.pathname)) {
      throw new Error('KEYCLOAK_ISSUER_URL must identify a realm');
   }
   keycloakProjectMap();

   validateConfiguredPositiveIntegers();

   if (deploymentEnvironment !== 'development') {
      if (process.env.BON3_UPSTREAM_TLS_INSECURE === 'true') {
         throw new Error(
            'BON3_UPSTREAM_TLS_INSECURE must be false in stage and production'
         );
      }
      if (requiredEnvironmentVariable('BON3_AUTH_SECRET').length < 32) {
         throw new Error(
            'BON3_AUTH_SECRET must contain at least 32 characters'
         );
      }
      if (
         requiredEnvironmentVariable('BON3_GATEWAY_SHARED_SECRET').length < 32
      ) {
         throw new Error(
            'BON3_GATEWAY_SHARED_SECRET must contain at least 32 characters'
         );
      }
      for (const name of ['S3_SECRET_ACCESS_KEY', 'KEYCLOAK_CLIENT_SECRET']) {
         if (requiredEnvironmentVariable(name).length < 16) {
            throw new Error(`${name} must contain at least 16 characters`);
         }
      }
      const encryptionKey = Buffer.from(
         requiredEnvironmentVariable('BON3_TOKEN_ENCRYPTION_KEY'),
         'base64'
      );
      if (encryptionKey.length !== 32) {
         throw new Error(
            'BON3_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key'
         );
      }
      if (
         deploymentEnvironment === 'production' &&
         process.env.SWAGGER_ENABLED === 'true'
      ) {
         throw new Error('SWAGGER_ENABLED cannot be enabled in production');
      }
      const trustedProxyHops = Number(
         requiredEnvironmentVariable('BON3_TRUST_PROXY_HOPS')
      );
      if (!Number.isInteger(trustedProxyHops) || trustedProxyHops < 1) {
         throw new Error(
            'BON3_TRUST_PROXY_HOPS must be a positive integer in stage or production'
         );
      }

      const origins = requiredEnvironmentVariable('BON3_ADMIN_ALLOWED_ORIGINS');
      if (origins.split(',').some(origin => origin.trim() === '*')) {
         throw new Error(
            'BON3_ADMIN_ALLOWED_ORIGINS cannot contain * in stage or production'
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
               'BON3_ADMIN_ALLOWED_ORIGINS must contain valid origins'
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
   name: 'S3_ENDPOINT' | 'KEYCLOAK_ISSUER_URL' | 'METATI_BASE_URL',
   requireTls: boolean
): void {
   const value = process.env[name]?.trim();
   if (value) {
      let url: URL;
      try {
         url = new URL(value);
      } catch {
         throw new Error(`${name} must be a valid URL`);
      }
      if (url.username || url.password || url.search || url.hash) {
         throw new Error(
            `${name} cannot contain credentials, a query or a fragment`
         );
      }
      if (requireTls && url.protocol !== 'https:') {
         throw new Error(`${name} must use https in stage and production`);
      }
      if (!['http:', 'https:'].includes(url.protocol)) {
         throw new Error(`${name} must use the http or https protocol`);
      }
   }
}

function validateConfiguredPositiveIntegers(): void {
   for (const name of [
      'KEYCLOAK_AUTH_TIMEOUT_MS',
      'S3_TIMEOUT_MS',
      'S3_MAX_READ_BYTES',
      'S3_MAX_UPLOAD_BYTES',
      'BON3_PROXY_TIMEOUT_MS',
      'BON3_PROXY_MAX_RESPONSE_BYTES',
      'BON3_AUTH_RATE_LIMIT_MAX',
      'BON3_AUTH_RATE_LIMIT_WINDOW_SECONDS',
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
