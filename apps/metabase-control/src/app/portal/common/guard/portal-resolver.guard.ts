import { labelRequest } from '../../../observability/tracing/helper/request-span';
import {
   BadRequestException,
   CanActivate,
   ExecutionContext,
   Injectable
} from '@nestjs/common';
import { Request } from 'express';
import { Reflector } from '@nestjs/core';
import { timingSafeEqual } from 'node:crypto';
import { ChannelAccessService } from '../../channels/service/channel-access.service';
import { PortalAccessService } from '../../catalog/service/portal-access.service';
import {
   OMNI_CHANNELS,
   OmniChannel,
   SupportedLocale
} from '@metabase-workspace/control/contracts';
import { RESOLVE_PORTAL_FROM_DOMAIN_KEY } from '../helper/portal-context';
import type { RequestWithPortalContext } from '../types/portal-context.types';
import {
   isPortalName,
   normalizePortalName
} from '@metabase-workspace/control/validators';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';

const SUPPORTED_LOCALES: SupportedLocale[] = ['fa', 'en'];
const BROWSER_CHANNELS = new Set<OmniChannel>(['web', 'pwa', 'android', 'ios']);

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
      const requestedChannel = this.resolveChannel(req);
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
      // Only public portal routes carry both values. Admin routes may contain a
      // portalName too and must remain manageable from the control web app.
      const effectivePortalName = canonicalPortalName ?? headerPortalName;
      const channel =
         lang && canonicalPortalName
            ? await this.portals.assertChannelAccess(
                 canonicalPortalName,
                 requestedChannel
              )
            : headerPortalName
              ? await this.portals.assertChannelAccess(
                   headerPortalName,
                   requestedChannel
                )
              : requestedChannel;
      await this.channels.assertAccess(channel, req.headers.origin);
      if (
         effectivePortalName &&
         ((lang && canonicalPortalName) || headerPortalName)
      ) {
         if (
            process.env.NODE_ENV === 'production' &&
            (channel === 'web' || channel === 'pwa')
         ) {
            await this.portals.assertDomainAccess(effectivePortalName, {
               origin: req.headers.origin,
               hostname: req.hostname
            });
         }
      }
      labelRequest(req, {
         'metabase.channel': channel,
         ...(lang ? { 'metabase.lang': lang } : {}),
         ...(effectivePortalName
            ? { 'metabase.portal': effectivePortalName }
            : {})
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
      const raw = req.headers['x-metabase-portal'];
      const value = Array.isArray(raw) ? raw[0] : raw;
      if (value === undefined) return undefined;
      if (!isPortalName(value)) throw new BadRequestException('invalid_portal');
      return normalizePortalName(value);
   }

   private resolveChannel(req: Request): OmniChannel {
      const production = process.env.NODE_ENV === 'production';
      const trustedHeader = req.headers['x-metabase-channel'];
      const developmentHeader =
         trustedHeader ?? req.headers['x-metabank-channel'];
      const raw = production
         ? (trustedHeader ?? 'web')
         : (developmentHeader ?? req.query.channel ?? 'web');
      const value = Array.isArray(raw) ? raw[0] : String(raw);
      if (!OMNI_CHANNELS.includes(value as OmniChannel))
         throw new BadRequestException('invalid_channel');
      if (production && !BROWSER_CHANNELS.has(value as OmniChannel)) {
         this.assertTrustedGateway(req);
      }
      return value as OmniChannel;
   }

   private assertTrustedGateway(req: Request): void {
      const expected = requiredEnvironmentVariable(
         'METABASE_GATEWAY_SHARED_SECRET'
      );
      const raw = req.headers['x-metabase-gateway-secret'];
      const actual = Array.isArray(raw) ? raw[0] : String(raw ?? '');
      const expectedBytes = Buffer.from(expected);
      const actualBytes = Buffer.from(actual);
      if (
         expectedBytes.length < 32 ||
         expectedBytes.length !== actualBytes.length ||
         !timingSafeEqual(expectedBytes, actualBytes)
      ) {
         throw new BadRequestException('untrusted_channel_header');
      }
   }

   private hasChannelSignal(req: Request): boolean {
      return Boolean(
         req.headers['x-metabase-channel'] ||
         (process.env.NODE_ENV !== 'production' &&
            req.headers['x-metabank-channel']) ||
         (process.env.NODE_ENV !== 'production' && req.query.channel)
      );
   }
}
