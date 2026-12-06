import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { PortalSessionRefreshService } from '../../auth/session/service/portal-session-refresh.service';
import { ProxyAccessService } from './proxy-access.service';
import { ProxyRouteService } from './proxy-route.service';
import type { ProxyRequest, ServiceProxyTarget } from '../types/proxy.types';
import { ProxyUpstreamService } from '../upstream/service/proxy-upstream.service';

@Injectable()
export class ProxyService {
   constructor(
      private readonly routes: ProxyRouteService,
      private readonly access: ProxyAccessService,
      private readonly upstream: ProxyUpstreamService,
      private readonly session: PortalSessionRefreshService
   ) {}

   async forward(
      params: Record<string, string | undefined>,
      req: ProxyRequest,
      res: Response
   ): Promise<void> {
      const route = await this.routes.resolve(params);
      this.routes.assertRequestAllowed(route, req);
      const token = await this.access.authorize(route, req);
      return this.upstream.forward(
         route,
         req,
         res,
         token,
         refreshesSession(route, req)
            ? async () => {
                 await this.session.refresh(req, res);
              }
            : undefined
      );
   }

   async forwardPublicMetadocDownload(
      resource: 'images' | 'files',
      params: Record<string, string | undefined>,
      req: ProxyRequest,
      res: Response
   ): Promise<void> {
      const route = await this.routes.resolve({
         microserviceKey: 'metadoc',
         version: params.version,
         path: `${resource}/download/${String(params.refId ?? '')}`
      });
      this.routes.assertRequestAllowed(route, req);
      return this.upstream.forward(route, req, res);
   }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * A change (not a read) through a service flagged `refreshesSession`, e.g.
 * submitting KYC, may raise the user's level: reissue the access token so
 * the portal's pages and menus follow without waiting for its expiry.
 */
function refreshesSession(
   route: ServiceProxyTarget,
   req: ProxyRequest
): boolean {
   return (
      route.refreshesSession === true &&
      !SAFE_METHODS.has(req.method.toUpperCase())
   );
}
