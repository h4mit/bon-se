import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { ViewerClaims } from '@bon3/control-contracts';
import { resolveProxyPortal } from '../helper/resolve-proxy-portal';
import { PortalSessionRepository } from '../../auth/session/repository/portal-session.repository';
import { currentRequestId } from '../../observability/request-context/middleware/request-context.middleware';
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
      const portalName = await resolveProxyPortal(
         req,
         this.sessions,
         this.portals
      );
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
               'keycloak_token_missing',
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

      const token = await this.optionalKeycloakToken(req);
      if (!access.anonymousAllowed && !token) {
         throw new HttpException(
            'keycloak_token_missing',
            HttpStatus.UNAUTHORIZED
         );
      }
      if (token) this.recordAttachedToken(route.microserviceKey);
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

   private async optionalKeycloakToken(
      req: ProxyRequest
   ): Promise<string | undefined> {
      if (!req.user) return undefined;
      const sessionId = req.cookies?.b3_session;
      const appAccessToken = req.cookies?.b3_access;
      if (!sessionId || !appAccessToken) return undefined;
      return (
         (await this.sessions.keycloakAccessToken(sessionId, appAccessToken)) ??
         undefined
      );
   }

   private recordAttachedToken(microserviceKey: string): void {
      this.logger.debug({
         event: 'proxy.authorization.attached',
         ...(currentRequestId() ? { requestId: currentRequestId() } : {}),
         microserviceKey,
         scheme: 'Bearer',
         source: 'session-vault'
      });
   }
}
