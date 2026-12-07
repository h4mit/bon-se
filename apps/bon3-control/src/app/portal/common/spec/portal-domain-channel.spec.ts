import { ForbiddenException } from '@nestjs/common';
import { resolverFixture } from './portal-resolver.test-helpers';

describe('production portal domain policy', () => {
   const nodeEnv = process.env.NODE_ENV;
   beforeEach(() => {
      process.env.NODE_ENV = 'production';
   });
   afterEach(() => {
      if (nodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = nodeEnv;
   });

   it.each(['web', 'pwa', 'android', 'ios'])(
      'checks the registered host for %s',
      async channel => {
         const { request, context, guard, portals } = resolverFixture();
         request.params = { lang: 'fa', portalName: 'Bon3' };
         request.headers = { 'x-bon3-channel': channel };
         request.hostname = 'portal.example.test';

         await expect(guard.canActivate(context)).resolves.toBe(true);
         expect(portals.assertChannelAccess).toHaveBeenCalledWith(
            'bon3',
            channel
         );
         expect(portals.assertDomainAccess).toHaveBeenCalledWith('bon3', {
            origin: undefined,
            hostname: request.hostname
         });
         expect(request.portalContext?.portalName).toBe('bon3');
      }
   );

   it.each(['web', 'pwa', 'android', 'ios'])(
      'checks the origin before setting the portal on %s auth requests',
      async channel => {
         const { request, guard, context, portals } = resolverFixture();
         request.headers = {
            'x-bon3-portal': 'Bon3',
            'x-bon3-channel': channel,
            origin: 'https://other.example.test'
         };
         request.hostname = 'portal.example.test';
         portals.assertDomainAccess.mockRejectedValue(
            new ForbiddenException('portal_domain_denied')
         );

         await expect(guard.canActivate(context)).rejects.toThrow(
            'portal_domain_denied'
         );
         expect(portals.assertDomainAccess).toHaveBeenCalledWith('bon3', {
            origin: request.headers.origin,
            hostname: request.hostname
         });
         expect(request.portalContext).toBeUndefined();
      }
   );
});
