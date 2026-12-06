import { MetapodAuthClient } from '../client/metapod-auth.client';
import { MetapodHttpClient } from '../client/metapod-http.client';

/** Points the client at a fake Metapod and replaces `fetch` per test. */
export function useFakeMetapod(): void {
   const originalBaseUrl = process.env.METAPOD_BASE_URL;
   const originalFetch = global.fetch;

   beforeEach(() => {
      process.env.METAPOD_BASE_URL = 'https://metapod.example.test';
      global.fetch = jest.fn();
   });

   afterAll(() => {
      global.fetch = originalFetch;
      if (originalBaseUrl === undefined) delete process.env.METAPOD_BASE_URL;
      else process.env.METAPOD_BASE_URL = originalBaseUrl;
   });
}

export function metapodClient(): MetapodAuthClient {
   return new MetapodAuthClient(new MetapodHttpClient());
}
