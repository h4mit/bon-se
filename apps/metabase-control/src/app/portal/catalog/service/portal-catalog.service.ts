import {
   BadRequestException,
   ConflictException,
   ForbiddenException,
   Injectable,
   NotFoundException
} from '@nestjs/common';
import {
   type PortalCatalog,
   resolvePortalKycChecks
} from '@metabase-workspace/control/contracts';
import {
   isPortalName,
   normalizePortalName
} from '@metabase-workspace/control/validators';
import { isAuthenticationReleaseReady } from '../../../widgets/policy/authentication-widget-release.policy';
import { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';
import type { PortalEntity } from '../../schema/index';
import { PortalCatalogRepository } from '../repository/portal-catalog.repository';
import { ReferenceConsistencyRepository } from '../../../shared/reference-consistency/repository/reference-consistency.repository';
import { widgetReferenceKey } from '../../../shared/reference-consistency/helper/reference-resource-key';

/** Portal catalog use cases: lookup by canonical name and validated writes. */
@Injectable()
export class PortalCatalogService {
   constructor(
      private readonly portals: PortalCatalogRepository,
      private readonly releases: WidgetReleaseRepository,
      private readonly consistency: ReferenceConsistencyRepository
   ) {}

   list(): Promise<PortalEntity[]> {
      return this.portals.list();
   }

   /** @throws NotFoundException for an unknown portal. */
   async get(portalName: string): Promise<PortalEntity> {
      const portal = await this.portals.findByName(canonicalName(portalName));
      if (!portal) throw new NotFoundException('portal_not_found');
      return { ...portal, portalName: normalizePortalName(portal.portalName) };
   }

   /** Like `get`, but a paused or archived portal is forbidden. */
   async getActive(portalName: string): Promise<PortalEntity> {
      const portal = await this.get(portalName);
      if (portal.status === 'archived' || portal.status === 'paused') {
         throw new ForbiddenException('portal_is_not_active');
      }
      return portal;
   }

   exists(portalName: string): Promise<boolean> {
      return this.portals.exists(canonicalName(portalName));
   }

   async delete(portalName: string): Promise<void> {
      const name = canonicalName(portalName);
      if (name === 'default')
         throw new ForbiddenException('default_portal_immutable');
      if (!(await this.portals.deleteEmpty(name)))
         throw new NotFoundException('portal_not_found');
   }

   async upsert(payload: PortalCatalog): Promise<{ ok: boolean }> {
      const portalName = normalizePortalName(payload.portalName);
      if (!isPortalName(portalName)) {
         throw new BadRequestException('invalid_portal');
      }
      const write = async (): Promise<void> => {
         if (payload.authWidgetId) {
            await this.assertAuthenticationWidget(payload.authWidgetId);
         }
         if (await this.portals.isDomainTaken(portalName, payload.domains)) {
            throw new ConflictException('portal_domain_conflict');
         }
         await this.portals.save(canonicalPortal(payload, portalName));
      };
      if (payload.authWidgetId) {
         await this.consistency.withActive(
            [widgetReferenceKey(payload.authWidgetId)],
            write
         );
      } else {
         await write();
      }
      return { ok: true };
   }

   async setFavicon(portalName: string, assetId: string): Promise<void> {
      if (
         !(await this.portals.setFavicon(canonicalName(portalName), assetId))
      ) {
         throw new NotFoundException('portal_not_found');
      }
   }

   private async assertAuthenticationWidget(widgetId: string): Promise<void> {
      const release = await this.releases.active(widgetId, 'authentication');
      if (!release || !isAuthenticationReleaseReady(release)) {
         throw new BadRequestException('portal_auth_widget_invalid');
      }
   }
}

function canonicalName(portalName: string): string {
   const normalized = normalizePortalName(portalName);
   if (!isPortalName(normalized)) {
      throw new BadRequestException('invalid_portal');
   }
   return normalized;
}

/** Derived fields: KYC flag from its checks; only live public portals index. */
function canonicalPortal(
   payload: PortalCatalog,
   portalName: string
): PortalCatalog {
   const kycChecks = resolvePortalKycChecks(payload);
   return {
      ...payload,
      portalName,
      kycChecks,
      kycEnabled: kycChecks.length > 0,
      branding: {
         ...payload.branding,
         indexable:
            payload.portalType === 'private' || payload.status !== 'active'
               ? false
               : (payload.branding.indexable ?? true)
      }
   };
}
