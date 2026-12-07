import { Reflector } from '@nestjs/core';
import { PortalDomainController } from '../../catalog/controller/portal-config.controller';
import { RESOLVE_PORTAL_FROM_DOMAIN_KEY } from '../helper/portal-context';
import { resolverFixture } from './portal-resolver.test-helpers';

describe('PortalResolverGuard', () => {
   it('enforces the selected channel on public portal routes', async () => {
      const { request, guard, context, channels, portals } = resolverFixture();
      request.params = { lang: 'fa', portalName: 'bon3' };
      request.headers = { 'x-bon3-channel': 'android' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(channels.assertAccess).toHaveBeenCalledWith('android', undefined);
      expect(portals.assertChannelAccess).toHaveBeenCalledWith(
         'bon3',
         'android'
      );
   });

   it('supports the legacy product header in development only', async () => {
      const { request, guard, context, portals } = resolverFixture();
      request.params = { lang: 'fa', portalName: 'bon3' };
      request.headers = { 'x-bon3-dev-channel': 'ios' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(portals.assertChannelAccess).toHaveBeenCalledWith('bon3', 'ios');
   });

   it('does not apply public portal channel restrictions to admin routes', async () => {
      const { request, guard, context, portals } = resolverFixture();
      request.params = { portalName: 'mobile-only' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(portals.assertChannelAccess).not.toHaveBeenCalled();
   });

   it('defaults an ordinary browser request to web', async () => {
      const { request, guard, context, portals } = resolverFixture();
      request.params = { lang: 'en', portalName: 'bon3' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(portals.assertChannelAccess).toHaveBeenCalledWith('bon3', 'web');
   });

   it('lets domain bootstrap resolve the portal from hostname instead of a stale portal header', async () => {
      const { request, guard, context, channels, portals, reflector } =
         resolverFixture();
      reflector.getAllAndOverride.mockReturnValue(true);
      request.headers = {
         'x-bon3-portal': 'bon3',
         'x-bon3-channel': 'web'
      };
      request.hostname = 'partner.example.test';

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(channels.assertAccess).toHaveBeenCalledWith('web', undefined);
      expect(portals.assertChannelAccess).not.toHaveBeenCalled();
      expect(portals.assertDomainAccess).not.toHaveBeenCalled();
      expect(request.portalContext).toBeUndefined();
   });

   it('marks the domain-context endpoint as hostname-authoritative', () => {
      expect(
         new Reflector().get<boolean>(
            RESOLVE_PORTAL_FROM_DOMAIN_KEY,
            PortalDomainController.prototype.domainContext
         )
      ).toBe(true);
   });

   it('rejects an invalid portal header before any cookie-setting controller runs', async () => {
      const { request, guard, context, portals } = resolverFixture();
      request.headers = { 'x-bon3-portal': '../other-host' };

      await expect(guard.canActivate(context)).rejects.toMatchObject({
         response: { message: 'invalid_portal' }
      });

      expect(portals.assertDomainAccess).not.toHaveBeenCalled();
   });

   it('canonicalizes a mixed-case portal route before controller handling', async () => {
      const { request, guard, context, portals } = resolverFixture();
      request.params = { lang: 'fa', portalName: 'Bon3' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(request.params.portalName).toBe('bon3');
      expect(portals.assertChannelAccess).toHaveBeenCalledWith('bon3', 'web');
      expect(request.portalContext).toEqual(
         expect.objectContaining({ portalName: 'bon3' })
      );
   });
});
