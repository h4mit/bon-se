import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ChannelAccessService } from '../../channels/service/channel-access.service';
import type { PortalAccessService } from '../../catalog/service/portal-access.service';
import { PortalDomainController } from '../../catalog/controller/portal-config.controller';
import { RESOLVE_PORTAL_FROM_DOMAIN_KEY } from '../helper/portal-context';
import { PortalResolverGuard } from '../guard/portal-resolver.guard';

describe('PortalResolverGuard', () => {
   const channels = {
      assertAccess: jest.fn()
   } as unknown as jest.Mocked<ChannelAccessService>;
   const portals = {
      assertChannelAccess: jest.fn(),
      assertDomainAccess: jest.fn()
   } as unknown as jest.Mocked<PortalAccessService>;
   const request: {
      params: Record<string, string>;
      headers: Record<string, string>;
      query: Record<string, string>;
      hostname?: string;
      portalContext?: unknown;
   } = {
      params: {},
      headers: {},
      query: {}
   };
   const reflector = {
      getAllAndOverride: jest.fn<boolean, [string, unknown[]]>()
   } as unknown as jest.Mocked<Reflector>;
   const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => jest.fn(),
      getClass: () => class TestController {}
   } as unknown as ExecutionContext;
   const guard = new PortalResolverGuard(channels, portals, reflector);

   beforeEach(() => {
      jest.clearAllMocks();
      portals.assertChannelAccess.mockImplementation((_portalName, channel) =>
         Promise.resolve(channel)
      );
      request.params = {};
      request.headers = {};
      request.query = {};
      request.hostname = undefined;
      request.portalContext = undefined;
      reflector.getAllAndOverride.mockReturnValue(false);
   });

   it('enforces the selected channel on public portal routes', async () => {
      request.params = { lang: 'fa', portalName: 'metabank' };
      request.headers = { 'x-metabase-channel': 'android' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(channels.assertAccess).toHaveBeenCalledWith('android', undefined);
      expect(portals.assertChannelAccess).toHaveBeenCalledWith(
         'metabank',
         'android'
      );
   });

   it('supports the legacy product header in development only', async () => {
      request.params = { lang: 'fa', portalName: 'metabank' };
      request.headers = { 'x-metabank-channel': 'ios' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(portals.assertChannelAccess).toHaveBeenCalledWith(
         'metabank',
         'ios'
      );
   });

   it('does not apply public portal channel restrictions to admin routes', async () => {
      request.params = { portalName: 'mobile-only' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(portals.assertChannelAccess).not.toHaveBeenCalled();
   });

   it('defaults an ordinary browser request to web', async () => {
      request.params = { lang: 'en', portalName: 'metabank' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(portals.assertChannelAccess).toHaveBeenCalledWith(
         'metabank',
         'web'
      );
   });

   it('accepts the PWA mobile-web channel without native gateway attestation', async () => {
      const nodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      request.params = { lang: 'fa', portalName: 'metabank' };
      request.headers = {
         'x-metabase-channel': 'pwa',
         origin: 'https://metabase-portal.fam724.ir'
      };

      try {
         await expect(guard.canActivate(context)).resolves.toBe(true);
      } finally {
         if (nodeEnv === undefined) delete process.env.NODE_ENV;
         else process.env.NODE_ENV = nodeEnv;
      }

      expect(portals.assertChannelAccess).toHaveBeenCalledWith(
         'metabank',
         'pwa'
      );
      expect(portals.assertDomainAccess).toHaveBeenCalled();
   });

   it('accepts a native app channel in production without gateway attestation', async () => {
      const nodeEnv = process.env.NODE_ENV;
      const gatewaySecret = process.env.METABASE_GATEWAY_SHARED_SECRET;
      process.env.NODE_ENV = 'production';
      process.env.METABASE_GATEWAY_SHARED_SECRET = 'a'.repeat(32);
      request.params = { lang: 'fa', portalName: 'metabank' };
      request.headers = { 'x-metabase-channel': 'android' };

      try {
         await expect(guard.canActivate(context)).resolves.toBe(true);
      } finally {
         if (nodeEnv === undefined) delete process.env.NODE_ENV;
         else process.env.NODE_ENV = nodeEnv;
         if (gatewaySecret === undefined)
            delete process.env.METABASE_GATEWAY_SHARED_SECRET;
         else process.env.METABASE_GATEWAY_SHARED_SECRET = gatewaySecret;
      }

      // Native apps run the portal in a web view, so the channel is checked
      // against the portal and channel policy, but not against portal domains.
      expect(portals.assertChannelAccess).toHaveBeenCalledWith(
         'metabank',
         'android'
      );
      expect(channels.assertAccess).toHaveBeenCalledWith('android', undefined);
      expect(portals.assertDomainAccess).not.toHaveBeenCalled();
   });

   it('uses the trusted request hostname when a same-origin GET omits Origin', async () => {
      const nodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      request.params = { lang: 'fa', portalName: 'metabank' };
      request.hostname = 'metabase-portal.fam724.ir';

      try {
         await expect(guard.canActivate(context)).resolves.toBe(true);
      } finally {
         if (nodeEnv === undefined) delete process.env.NODE_ENV;
         else process.env.NODE_ENV = nodeEnv;
      }

      expect(portals.assertDomainAccess).toHaveBeenCalledWith('metabank', {
         origin: undefined,
         hostname: 'metabase-portal.fam724.ir'
      });
   });

   it('binds portal auth traffic to the configured portal domain', async () => {
      const nodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      request.headers = {
         'x-metabase-portal': 'MetaBank',
         origin: 'https://portal.example.com'
      };
      request.hostname = 'portal.example.com';

      try {
         await expect(guard.canActivate(context)).resolves.toBe(true);
      } finally {
         if (nodeEnv === undefined) delete process.env.NODE_ENV;
         else process.env.NODE_ENV = nodeEnv;
      }

      expect(portals.assertChannelAccess).toHaveBeenCalledWith(
         'metabank',
         'web'
      );
      expect(portals.assertDomainAccess).toHaveBeenCalledWith('metabank', {
         origin: 'https://portal.example.com',
         hostname: 'portal.example.com'
      });
      expect(request.portalContext).toEqual(
         expect.objectContaining({ portalName: 'metabank' })
      );
   });

   it('lets domain bootstrap resolve the portal from hostname instead of a stale portal header', async () => {
      reflector.getAllAndOverride.mockReturnValue(true);
      request.headers = {
         'x-metabase-portal': 'metabank',
         'x-metabase-channel': 'web'
      };
      request.hostname = 'ti.metabank724.com';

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
      request.headers = { 'x-metabase-portal': '../other-host' };

      await expect(guard.canActivate(context)).rejects.toMatchObject({
         response: { message: 'invalid_portal' }
      });

      expect(portals.assertDomainAccess).not.toHaveBeenCalled();
   });

   it('canonicalizes a mixed-case portal route before controller handling', async () => {
      request.params = { lang: 'fa', portalName: 'MetaBank' };

      await expect(guard.canActivate(context)).resolves.toBe(true);

      expect(request.params.portalName).toBe('metabank');
      expect(portals.assertChannelAccess).toHaveBeenCalledWith(
         'metabank',
         'web'
      );
      expect(request.portalContext).toEqual(
         expect.objectContaining({ portalName: 'metabank' })
      );
   });
});
