import { labelRequest } from '../../../observability/tracing/helper/request-span';
import {
   BadRequestException,
   CanActivate,
   ExecutionContext,
   Injectable
} from '@nestjs/common';
import { Request } from 'express';
import { Reflector } from '@nestjs/core';
import { BROWSER_CHANNELS, resolveChannel } from '../helper/request-channel';
import { ChannelAccessService } from '../../channels/service/channel-access.service';
import { PortalAccessService } from '../../catalog/service/portal-access.service';
import { SupportedLocale } from '@bon3/control-contracts';
import { RESOLVE_PORTAL_FROM_DOMAIN_KEY } from '../helper/portal-context';
import type { RequestWithPortalContext } from '../types/portal-context.types';
import { isPortalName, normalizePortalName } from '@bon3/control-validators';

const SUPPORTED_LOCALES: SupportedLocale[] = ['fa', 'en'];

@Injectable()
export class PortalResolverGuard implements CanActivate {
   constructor(
      private readonly channels: ChannelAccessService,
      private readonly portals: PortalAccessService,
      private readonly reflector: Reflector
   ) {}

   async canActivate(context: ExecutionContext): Promise<boolean> {
      const req = context
         .switchToHttp()
         .getRequest<RequestWithPortalContext & Request>();
      const { lang, portalName, pageName } = req.params as Record<
         string,
         string | undefined
      >;
      const resolvePortalFromDomain = this.reflector.getAllAndOverride<boolean>(
         RESOLVE_PORTAL_FROM_DOMAIN_KEY,
         [context.getHandler(), context.getClass()]
      );
      // Domain bootstrap is authoritative from the request hostname. A stale or
      // client-supplied portal header must not preselect a different portal.
      const headerPortalName = resolvePortalFromDomain
         ? undefined
         : this.portalHeader(req);
      const hasPortalContext = Boolean(
         lang || portalName || pageName || headerPortalName
      );
      if (!hasPortalContext && !this.hasChannelSignal(req)) return true;
      const requestedChannel = resolveChannel(req);
      if (!hasPortalContext) {
         await this.channels.assertAccess(requestedChannel, req.headers.origin);
         return true;
      }
      if (lang && !SUPPORTED_LOCALES.includes(lang as SupportedLocale))
         throw new BadRequestException('invalid_lang');
      if (portalName && !isPortalName(portalName))
         throw new BadRequestException('invalid_portal');
      const canonicalPortalName = portalName
         ? normalizePortalName(portalName)
         : undefined;
      if (canonicalPortalName) req.params.portalName = canonicalPortalName;
      if (pageName && !/^[a-z0-9-]{1,64}$/i.test(pageName))
         throw new BadRequestException('invalid_page');
      const publicRoute = lang || /^\/(?:api\/)?portal\//i.test(req.path);
      const scopedRoute =
         !/^\/(?:api\/)?(?:admin|auth\/control|healthz|readyz)(?:\/|$)/i.test(
            req.path
         );
      const selectedPortal =
         (publicRoute && scopedRoute ? canonicalPortalName : undefined) ??
         headerPortalName;
      const channel = selectedPortal
         ? await this.portals.assertChannelAccess(
              selectedPortal,
              requestedChannel
           )
         : requestedChannel;
      await this.channels.assertAccess(channel, req.headers.origin);
      if (
         selectedPortal &&
         process.env.NODE_ENV === 'production' &&
         BROWSER_CHANNELS.has(channel)
      ) {
         await this.portals.assertDomainAccess(selectedPortal, {
            origin: req.headers.origin,
            hostname: req.hostname
         });
      }
      const effectivePortalName = scopedRoute ? selectedPortal : undefined;
      labelRequest(req, {
         'bon3.channel': channel,
         ...(lang ? { 'bon3.lang': lang } : {}),
         ...(effectivePortalName ? { 'bon3.portal': effectivePortalName } : {})
      });
      req.portalContext = {
         lang: lang as SupportedLocale | undefined,
         portalName: effectivePortalName,
         pageName,
         channel
      };
      return true;
   }

   private portalHeader(req: Request): string | undefined {
      const raw = req.headers['x-bon3-portal'];
      const value = Array.isArray(raw) ? raw[0] : raw;
      if (value === undefined) return undefined;
      if (!isPortalName(value)) throw new BadRequestException('invalid_portal');
      return normalizePortalName(value);
   }

   private hasChannelSignal(req: Request): boolean {
      return Boolean(
         req.headers['x-bon3-channel'] ||
         (process.env.NODE_ENV !== 'production' &&
            req.headers['x-bon3-dev-channel']) ||
         (process.env.NODE_ENV !== 'production' && req.query.channel)
      );
   }
}
