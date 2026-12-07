import { MetatiAuthClient } from '../client/metati-auth.client';

describe('MetatiAuthClient', () => {
   const originalBaseUrl = process.env.METATI_BASE_URL;
   const originalFetch = global.fetch;

   beforeEach(() => {
      process.env.METATI_BASE_URL = 'https://partner.example.test/registration';
      global.fetch = jest.fn().mockImplementation(() =>
         Promise.resolve(
            new Response(JSON.stringify({ success: true, data: null }), {
               status: 200,
               headers: { 'content-type': 'application/json' }
            })
         )
      );
   });

   afterAll(() => {
      global.fetch = originalFetch;
      if (originalBaseUrl === undefined) delete process.env.METATI_BASE_URL;
      else process.env.METATI_BASE_URL = originalBaseUrl;
   });

   it('starts registration with the exact Metati contract', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: true,
               data: { challenge_id: 'challenge-1' }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
         )
      );

      await expect(
         new MetatiAuthClient().start({
            childNationalCode: '0023309628',
            childBirthDate: '2015-09-17',
            parentPhoneNumber: '09124587573'
         })
      ).resolves.toEqual({
         challengeId: 'challenge-1',
         expiresIn: 120,
         otpLength: 5
      });

      expect(request()).toMatchObject({
         url: 'https://partner.example.test/registration',
         body: {
            child_national_code: '0023309628',
            child_birth_date: '2015-09-17',
            parent_phone_number: '09124587573'
         }
      });
      const options = jest.mocked(global.fetch).mock.calls[0][1];
      const headers = new Headers(options?.headers);
      expect(headers.get('x-bon3-client')).toBe('control');
      expect(headers.has('authorization')).toBe(false);
   });

   it('maps the internal challenge to the Metati challenge id', async () => {
      const client = new MetatiAuthClient();
      await client.verify('challenge-1', '12345');
      await client.resend('challenge-1');

      expect(request(0)).toMatchObject({
         url: 'https://partner.example.test/registration/verify',
         body: { challenge_id: 'challenge-1', otp: '12345' }
      });
      expect(request(1)).toMatchObject({
         url: 'https://partner.example.test/registration/resend',
         body: { challenge_id: 'challenge-1' }
      });
   });

   it('completes registration without expecting tokens', async () => {
      await expect(
         new MetatiAuthClient().complete('challenge-1', {
            username: 'metati_child',
            password: 'StrongPass123!',
            passwordConfirmation: 'StrongPass123!'
         })
      ).resolves.toBeUndefined();

      expect(request()).toMatchObject({
         url: 'https://partner.example.test/registration/complete',
         body: {
            challenge_id: 'challenge-1',
            username: 'metati_child',
            password: 'StrongPass123!',
            password_confirmation: 'StrongPass123!'
         }
      });
   });

   it('preserves upstream rate limiting without exposing its body', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ error: 'sensitive' }), {
            status: 429
         })
      );

      await expect(
         new MetatiAuthClient().resend('challenge-1')
      ).rejects.toMatchObject({
         status: 429,
         response: {
            code: 'metati_rate_limited',
            details: { source: 'metati', statusCode: 429 }
         }
      });
   });

   it('rejects a start response without the upstream challenge id', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(JSON.stringify({ success: true, data: {} }), {
            status: 200
         })
      );

      await expect(
         new MetatiAuthClient().start({
            childNationalCode: '0023309628',
            childBirthDate: '2015-09-17',
            parentPhoneNumber: '09124587573'
         })
      ).rejects.toMatchObject({ status: 502 });
   });

   function request(index = 0): { url: string; body: unknown } {
      const [url, options] = jest.mocked(global.fetch).mock.calls[index];
      return {
         url: String(url),
         body: JSON.parse(String(options?.body)) as unknown
      };
   }
});
