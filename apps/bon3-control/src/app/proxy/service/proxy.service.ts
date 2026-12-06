import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { PortalSessionRefreshService } from '../../auth/session/service/portal-session-refresh.service';
import { ProxyAccessService } from './proxy-access.service';
import { ProxyRouteService } from './proxy-route.service';
import type { ProxyRequest, ServiceProxyTarget } from '../types/proxy.types';
import { ProxyUpstreamService } from '../upstream/service/proxy-upstream.service';
import { S3ObjectClient } from '../../shared/object-storage/client/s3-object.client';
import { ApplicationError } from '../../shared/errors/application-error';

@Injectable()
export class ProxyService {
   constructor(
      private readonly routes: ProxyRouteService,
      private readonly access: ProxyAccessService,
      private readonly upstream: ProxyUpstreamService,
      private readonly session: PortalSessionRefreshService,
      private readonly objects: S3ObjectClient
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
      const { version, refId } = params;
      if (
         !version ||
         !refId ||
         !/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(version) ||
         !/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(refId)
      ) {
         throw new ApplicationError('invalid_storage_asset_id', 'bad_request');
      }
      const route = await this.routes.resolve({
         microserviceKey: 'metadoc',
         version,
         path: `${resource}/download/${refId}`
      });
      this.routes.assertRequestAllowed(route, req);
      const object = await this.objects.download(
         `public/${version}/${resource}/${refId}`
      );
      res.setHeader(
         'content-type',
         object.contentType ?? 'application/octet-stream'
      );
      res.setHeader('x-content-type-options', 'nosniff');
      res.setHeader(
         'content-security-policy',
         "default-src 'none'; sandbox; frame-ancestors 'none'"
      );
      if (object.etag) res.setHeader('etag', object.etag);
      res.status(200).send(object.body);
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
