import { KeycloakAuthClient } from '../client/keycloak-auth.client';
import { KeycloakHttpClient } from '../client/keycloak-http.client';

/** Points the client at a fake Keycloak and replaces `fetch` per test. */
export function useFakeKeycloak(): void {
   const config = {
      KEYCLOAK_ISSUER_URL: 'https://keycloak.example.test/realms/demo',
      KEYCLOAK_CLIENT_ID: 'test-client',
      KEYCLOAK_CLIENT_SECRET: 'test-client-secret',
      KEYCLOAK_AUTH_TIMEOUT_MS: '1000'
   };
   const original = Object.fromEntries(
      Object.keys(config).map(key => [key, process.env[key]])
   );
   const originalFetch = global.fetch;

   beforeEach(() => {
      Object.assign(process.env, config);
      global.fetch = jest.fn();
   });

   afterAll(() => {
      global.fetch = originalFetch;
      for (const [key, value] of Object.entries(original)) {
         if (value === undefined) delete process.env[key];
         else process.env[key] = value;
      }
   });
}

export function keycloakClient(): KeycloakAuthClient {
   return new KeycloakAuthClient(new KeycloakHttpClient());
}
