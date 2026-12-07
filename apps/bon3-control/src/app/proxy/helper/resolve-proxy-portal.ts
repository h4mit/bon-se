import { HttpException, HttpStatus } from '@nestjs/common';
import { isPortalName, normalizePortalName } from '@bon3/control-validators';
import type { PortalSessionRepository } from '../../auth/session/repository/portal-session.repository';
import type { PortalAccessService } from '../../portal/catalog/service/portal-access.service';
import type { ProxyRequest } from '../types/proxy.types';
export async function resolveProxyPortal(
   req: ProxyRequest,
   sessions: PortalSessionRepository,
   portals: PortalAccessService
): Promise<string> {
   const contextPortal = req.portalContext?.portalName;
   const sessionPortal =
      req.user && req.cookies?.b3_session
         ? await sessions.portalName(req.cookies.b3_session)
         : null;
   if (
      contextPortal &&
      sessionPortal &&
      normalizePortalName(contextPortal) !== normalizePortalName(sessionPortal)
   ) {
      throw new HttpException('portal_context_mismatch', HttpStatus.FORBIDDEN);
   }
   if (sessionPortal) return setPortal(req, normalizePortalName(sessionPortal));
   if (contextPortal) return normalizePortalName(contextPortal);

   try {
      return setPortal(
         req,
         (await portals.resolveDomain(req.hostname)).portalName
      );
   } catch {
      const refererPortal = portalFromReferer(req);
      if (refererPortal) {
         if (process.env.NODE_ENV === 'production') {
            await portals.assertDomainAccess(refererPortal, {
               origin: req.headers.origin,
               hostname: req.hostname
            });
            return setPortal(req, refererPortal);
         }
         return refererPortal;
      }
   }
   throw new HttpException('portal_context_missing', HttpStatus.FORBIDDEN);
}

function portalFromReferer(req: ProxyRequest): string | null {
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

function setPortal(req: ProxyRequest, portalName: string): string {
   req.portalContext = { ...req.portalContext, portalName };
   return portalName;
}
