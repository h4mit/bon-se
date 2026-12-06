import type { RequestLocation } from '../types/portal-access.service.types';
import {
   BadRequestException,
   ForbiddenException,
   Injectable,
   NotFoundException
} from '@nestjs/common';
import type {
   OmniChannel,
   PortalDomainContext
} from '@metabase-workspace/control/contracts';
import { normalizePortalName } from '@metabase-workspace/control/validators';
import { PortalCatalogRepository } from '../repository/portal-catalog.repository';
import { PortalCatalogService } from './portal-catalog.service';

const HOSTNAME =
   /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Which portal a request may reach, by domain and client channel. */
@Injectable()
export class PortalAccessService {
   constructor(
      private readonly catalog: PortalCatalogService,
      private readonly portals: PortalCatalogRepository
   ) {}

   async resolveDomain(hostname: string): Promise<PortalDomainContext> {
      const portal = await this.portals.findActiveByDomain(
         normalizeHostname(hostname)
      );
      if (!portal) throw new NotFoundException('portal_domain_not_found');
      const locale =
         (portal.supportedLanguages ?? []).find(
            (value): value is 'fa' | 'en' => value === 'fa' || value === 'en'
         ) ?? 'fa';
      return { portalName: normalizePortalName(portal.portalName), locale };
   }

   /** The effective channel the portal is served on for this client. */
   async assertChannelAccess(
      portalName: string,
      channel: OmniChannel
   ): Promise<OmniChannel> {
      const portal = await this.catalog.getActive(portalName);
      const allowed = portal.channels?.length ? portal.channels : ['web'];
      if (allowed.includes(channel)) return channel;

      // A portal assigned only to PWA is deliberately browser reachable. The
      // shell receives the effective `pwa` channel and renders its mobile frame.
      if (
         channel === 'web' &&
         allowed.includes('pwa') &&
         !allowed.includes('web')
      ) {
         return 'pwa';
      }
      throw new ForbiddenException('portal_channel_denied');
   }

   /** Fails closed unless the request comes from one of the portal domains. */
   async assertDomainAccess(
      portalName: string,
      location: RequestLocation
   ): Promise<void> {
      const portal = await this.catalog.get(portalName);
      const domains = (portal.domains ?? []).map(value =>
         value.trim().toLowerCase().replace(/\.$/, '')
      );
      if (domains.length === 0) {
         throw new ForbiddenException('portal_domain_not_configured');
      }
      if (!domains.includes(requestHostname(location))) {
         throw new ForbiddenException('portal_domain_denied');
      }
   }
}

/** An explicit Origin wins; Host is only used when the browser omitted it. */
function requestHostname(location: RequestLocation): string {
   if (location.origin) {
      try {
         const origin = new URL(location.origin);
         if (!['http:', 'https:'].includes(origin.protocol)) throw new Error();
         return origin.hostname.toLowerCase().replace(/\.$/, '');
      } catch {
         throw new ForbiddenException('portal_origin_invalid');
      }
   }
   if (!location.hostname) {
      throw new ForbiddenException('portal_origin_required');
   }
   try {
      return normalizeHostname(location.hostname);
   } catch {
      throw new ForbiddenException('portal_origin_invalid');
   }
}

function normalizeHostname(value: string): string {
   const hostname = value.trim().toLowerCase().replace(/\.$/, '');
   if (!hostname || hostname.length > 253 || !HOSTNAME.test(hostname)) {
      throw new BadRequestException('invalid_portal_domain');
   }
   return hostname;
}
