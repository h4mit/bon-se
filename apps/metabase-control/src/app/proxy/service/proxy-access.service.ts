import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { ViewerClaims } from '@metabase-workspace/control/contracts';
import {
   isPortalName,
   normalizePortalName
} from '@metabase-workspace/control/validators';
import { PortalSessionRepository } from '../../auth/session/repository/portal-session.repository';
import {
   currentRequestId,
   setMetapodToken
} from '../../observability/request-context/middleware/request-context.middleware';
import { PortalAccessService } from '../../portal/catalog/service/portal-access.service';
import { PortalLayoutRepository } from '../../portal/pages/repository/portal-layout.repository';
import type { ProxyRequest, ServiceProxyTarget } from '../types/proxy.types';
import type { PortalWidgetProxyAccess } from '../../portal/pages/types/portal-layout.repository.types';

@Injectable()
export class ProxyAccessService {
   constructor(
      private readonly sessions: PortalSessionRepository,
      private readonly portals: PortalAccessService,
      private readonly layouts: PortalLayoutRepository,
      private readonly logger: Logger
   ) {}

   async authorize(
      route: ServiceProxyTarget,
      req: ProxyRequest
   ): Promise<string | undefined> {
      const portalName = await this.resolvePortalName(req);
      const claims = this.viewerClaims(req);
      const access = await this.access(route, req, portalName, claims);
      if (!access.assigned) {
         throw new HttpException(
            'portal_service_forbidden',
            HttpStatus.FORBIDDEN
         );
      }
      if (!access.allowed) {
         if (!req.user) {
            throw new HttpException(
               'metapod_token_missing',
               HttpStatus.UNAUTHORIZED
            );
         }
         if (access.kycDenied) {
            throw new HttpException(
               req.user?.kycLevel === 'verified'
                  ? 'kyc_level_forbidden'
                  : 'kyc_required',
               HttpStatus.FORBIDDEN
            );
         }
         throw new HttpException('permission_denied', HttpStatus.FORBIDDEN);
      }

      const token = await this.optionalMetapodToken(req);
      if (!access.anonymousAllowed && !token) {
         throw new HttpException(
            'metapod_token_missing',
            HttpStatus.UNAUTHORIZED
         );
      }
      if (token) this.recordAttachedToken(route.microserviceKey, token);
      return token;
   }

   /**
    * Widgets may call their services; a published action bar may also read
    * the one path its badge shows, with GET only.
    */
   private async access(
      route: ServiceProxyTarget,
      req: ProxyRequest,
      portalName: string,
      claims: ViewerClaims | null
   ): Promise<PortalWidgetProxyAccess> {
      const [widget, actionBar] = await Promise.all([
         this.layouts.widgetProxyAccess(portalName, route.widgetIds, claims),
         req.method === 'GET'
            ? this.layouts.actionBarProxyAccess(
                 portalName,
                 route.microserviceKey,
                 route.path,
                 claims
              )
            : undefined
      ]);
      return actionBar
         ? {
              assigned: widget.assigned || actionBar.assigned,
              allowed: widget.allowed || actionBar.allowed,
              anonymousAllowed:
                 widget.anonymousAllowed || actionBar.anonymousAllowed,
              kycDenied:
                 !(widget.allowed || actionBar.allowed) &&
                 (widget.kycDenied || actionBar.kycDenied)
           }
         : widget;
   }

   private viewerClaims(req: ProxyRequest): ViewerClaims | null {
      if (!req.user) return null;
      return {
         username: req.user.phone,
         roles: req.user.roles ?? [],
         permissions: req.user.permissions ?? [],
         kycLevel: req.user.kycLevel
      };
   }

   private async resolvePortalName(req: ProxyRequest): Promise<string> {
      const contextPortal = req.portalContext?.portalName;
      const sessionPortal = req.user
         ? await this.sessionPortalName(req.cookies?.mb_session)
         : null;
      if (
         contextPortal &&
         sessionPortal &&
         normalizePortalName(contextPortal) !==
            normalizePortalName(sessionPortal)
      ) {
         throw new HttpException(
            'portal_context_mismatch',
            HttpStatus.FORBIDDEN
         );
      }
      if (sessionPortal) return normalizePortalName(sessionPortal);
      if (contextPortal) return normalizePortalName(contextPortal);

      try {
         return (await this.portals.resolveDomain(req.hostname)).portalName;
      } catch {
         const refererPortal = this.portalFromReferer(req);
         if (refererPortal) {
            if (process.env.NODE_ENV === 'production') {
               await this.portals.assertDomainAccess(refererPortal, {
                  origin: req.headers.origin,
                  hostname: req.hostname
               });
            }
            return refererPortal;
         }
      }
      throw new HttpException('portal_context_missing', HttpStatus.FORBIDDEN);
   }

   private async sessionPortalName(
      sessionId: string | undefined
   ): Promise<string | null> {
      return sessionId ? this.sessions.portalName(sessionId) : null;
   }

   private portalFromReferer(req: ProxyRequest): string | null {
      const referer = req.get('referer');
      if (!referer) return null;
      try {
         const url = new URL(referer);
         if (url.hostname !== req.hostname) return null;
         const [portalName, lang] = url.pathname.split('/').filter(Boolean);
         if (
            !portalName ||
            !isPortalName(portalName) ||
            (lang !== 'fa' && lang !== 'en')
         ) {
            return null;
         }
         return normalizePortalName(portalName);
      } catch {
         return null;
      }
   }

   private async optionalMetapodToken(
      req: ProxyRequest
   ): Promise<string | undefined> {
      if (!req.user) return undefined;
      const sessionId = req.cookies?.mb_session;
      const appAccessToken = req.cookies?.mb_access;
      if (!sessionId || !appAccessToken) return undefined;
      return (await this.sessions.metapodAccessToken(sessionId)) ?? undefined;
   }

   private recordAttachedToken(microserviceKey: string, token: string): void {
      setMetapodToken(token);
      this.logger.debug({
         event: 'proxy.authorization.attached',
         ...(currentRequestId() ? { requestId: currentRequestId() } : {}),
         microserviceKey,
         scheme: 'Bearer',
         source: 'session-vault'
      });
   }
}
