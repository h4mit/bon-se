import { HttpException } from '@nestjs/common';
import type { Response } from 'express';
import { metapodClient, useFakeMetapod } from './metapod.test-helpers';

describe('MetapodHttpClient upstream errors', () => {
   useFakeMetapod();

   it('preserves Metapod rate-limit responses', async () => {
      jest
         .mocked(global.fetch)
         .mockResolvedValue(
            new Response(JSON.stringify({ success: false }), { status: 429 })
         );

      const promise = metapodClient().resendOtp('challenge-1');

      await expect(promise).rejects.toBeInstanceOf(HttpException);
      await expect(promise).rejects.toMatchObject({ status: 429 });
   });

   it('preserves the safe Metapod authentication message', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               requestId: 'metapod-request-auth-1',
               data: null,
               error: 'invalid credentials',
               success: false,
               code: 401
            }),
            {
               status: 401,
               headers: { 'content-type': 'application/json' }
            }
         )
      );

      await expect(
         metapodClient().startLogin('metabank', {
            username: '09121234567',
            password: 'incorrect-password'
         })
      ).rejects.toMatchObject({
         status: 401,
         upstreamCode: 401,
         upstreamMessage: {
            fa: 'invalid credentials',
            en: 'invalid credentials'
         },
         upstreamDetails: {
            source: 'metapod',
            statusCode: 401,
            upstreamCode: 401,
            requestId: 'metapod-request-auth-1'
         }
      });
   });

   it('maps an aborted Metapod request to a gateway timeout', async () => {
      const aborted = new Error('aborted');
      aborted.name = 'AbortError';
      jest.mocked(global.fetch).mockRejectedValue(aborted);

      await expect(
         metapodClient().resendOtp('challenge-1')
      ).rejects.toMatchObject({ status: 504 });
   });

   it('marks rejected requests as Metapod errors with its request id', async () => {
      jest.mocked(global.fetch).mockResolvedValue(
         new Response(
            JSON.stringify({
               success: false,
               requestId: 'metapod-request-1',
               error: 'project is not a recognized project',
               code: 422,
               data: null
            }),
            { status: 422, headers: { 'content-type': 'application/json' } }
         )
      );

      const promise = metapodClient().startLogin('unknown', {
         username: '09121234567',
         password: 'safe-password'
      });

      await expect(promise).rejects.toMatchObject({
         status: 422,
         upstreamCode: 422,
         upstreamMessage: {
            fa: 'project is not a recognized project',
            en: 'project is not a recognized project'
         },
         upstreamDetails: {
            source: 'metapod',
            statusCode: 422,
            requestId: 'metapod-request-1',
            upstreamCode: 422
         }
      });
   });
});
