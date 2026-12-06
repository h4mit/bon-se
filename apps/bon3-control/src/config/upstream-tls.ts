import { Agent, setGlobalDispatcher } from 'undici';
import { optionalEnvironmentVariable } from './environment-variable';

const INSECURE_VARIABLE = 'BON3_UPSTREAM_TLS_INSECURE';

/**
 * When enabled, backend-to-backend HTTP calls (every global `fetch`: proxy,
 * Keycloak, MetaTi) accept any certificate from any host. S3, MongoDB, Redis and
 * OTLP connections keep their own TLS verification.
 * @returns whether certificate verification was turned off.
 * @throws Error when the variable is neither `true` nor `false`.
 */
export function configureUpstreamTls(): boolean {
   const value = optionalEnvironmentVariable(INSECURE_VARIABLE);
   if (value !== undefined && value !== 'true' && value !== 'false') {
      throw new Error(`${INSECURE_VARIABLE} must be true or false`);
   }
   const insecure = value === 'true';
   if (insecure) {
      setGlobalDispatcher(
         new Agent({ connect: { rejectUnauthorized: false } })
      );
   }
   return insecure;
}
