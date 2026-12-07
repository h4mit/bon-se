import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { ChannelAccessService } from '../../channels/service/channel-access.service';
import type { PortalAccessService } from '../../catalog/service/portal-access.service';
import { PortalResolverGuard } from '../guard/portal-resolver.guard';

export function resolverFixture() {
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
      portalContext?: { portalName?: string };
      path?: string;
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

   portals.assertChannelAccess.mockImplementation((_name, channel) =>
      Promise.resolve(channel)
   );
   return { channels, portals, request, reflector, context, guard };
}
