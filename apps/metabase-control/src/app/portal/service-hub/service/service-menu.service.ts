import type { ServiceMenuRequest } from '../types/service-menu.service.types';
import { Injectable, Logger } from '@nestjs/common';
import {
   isPortalKycCheckEnabled,
   type OmniChannel,
   type PortalIconType,
   type ViewerClaims
} from '@metabase-workspace/control/contracts';
import { requiredEnvironmentVariable } from '../../../../config/environment-variable';
import { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { PortalCatalogRepository } from '../../catalog/repository/portal-catalog.repository';
import { normalizeRoute } from '../../pages/helper/portal-layout-menu.utils';
import { canViewAudience } from '../../common/policy/audience.policy';
import {
   canViewPage,
   canViewPageForKyc
} from '../../pages/policy/portal-page-access.policy';
import type {
   PortalPageEntity,
   ServiceCategoryEntity,
   ServiceItemEntity
} from '../../schema/index';
import { serviceCategoryCacheKey } from '../helper/service-category-cache';
import { ServiceCategoryRepository } from '../repository/service-category.repository';
import { serviceMenuPage } from '../helper/service-menu-page';

/**
 * The service menu a viewer sees: active categories with only the services
 * their channel and audience allow, labelled from the linked page. Results
 * are cached per audience; the cache is optional and never blocks a reply.
 */
@Injectable()
export class ServiceMenuService {
   private cacheWarningLogged = false;

   constructor(
      private readonly categories: ServiceCategoryRepository,
      private readonly portals: PortalCatalogRepository,
      private readonly cache: RedisJsonCacheService,
      private readonly logger: Logger
   ) {}

   async visibleMenu(request: ServiceMenuRequest): Promise<unknown> {
      const { portalName, lang, channel, claims } = request;
      const key = serviceCategoryCacheKey({
         portalName,
         lang,
         channel,
         userScope: claims?.username ?? null,
         roles: claims?.roles ?? [],
         permissions: claims?.permissions ?? [],
         kycLevel: claims?.kycLevel
      });
      const cached = await this.cache.get(key).catch(() => null);
      if (cached) return cached;

      const menu = await this.build(portalName, claims, channel as OmniChannel);
      await this.store(key, menu);
      return menu;
   }

   private async build(
      portalName: string,
      claims: ViewerClaims | null,
      channel: OmniChannel
   ): Promise<ServiceCategoryEntity[]> {
      const categories = await this.categories.listActive(portalName);
      const portal = await this.portals.findByName(portalName);
      const pages = portal?.pages ?? [];
      const kycEnabled = isPortalKycCheckEnabled(portal ?? {}, 'layout');
      return categories
         .map(category => ({
            ...category,
            services: (category.services ?? [])
               .filter(item =>
                  isServiceVisible(item, pages, claims, channel, kycEnabled)
               )
               .map(item =>
                  withPageLabels(item, serviceMenuPage(pages, item.route))
               )
         }))
         .filter(category => category.services.length > 0);
   }

   private async store(key: string, menu: unknown): Promise<void> {
      const ttl = Number(
         requiredEnvironmentVariable('SERVICE_MENU_CACHE_TTL_SECONDS')
      );
      if (ttl > 0) {
         await this.cache.set(key, menu, ttl).catch(error => {
            if (!this.cacheWarningLogged) {
               this.cacheWarningLogged = true;
               const reason =
                  error instanceof Error ? error.message : String(error);
               this.logger.warn(
                  `Service-category cache unavailable; serving MongoDB results (${reason})`
               );
            }
         });
      }
   }
}

function isServiceVisible(
   item: ServiceItemEntity,
   pages: readonly PortalPageEntity[],
   claims: ViewerClaims | null,
   channel: OmniChannel,
   kycEnabled: boolean
): boolean {
   if (item.isActive === false) return false;
   const channels = item.channels ?? [];
   if (channels.length && !channels.includes(channel)) return false;
   if (!canViewAudience(item, claims)) return false;
   const page = serviceMenuPage(pages, item.route);
   return (
      !page ||
      (page.status === 'published' &&
         canViewPage(page, claims) &&
         canViewPageForKyc(page, kycEnabled, claims?.kycLevel ?? null))
   );
}

/** Service icons override the linked page; page metadata remains the fallback. */
function withPageLabels(
   item: ServiceItemEntity,
   page: PortalPageEntity | undefined
): ServiceItemEntity & { iconType: PortalIconType } {
   if (
      !page ||
      normalizeRoute(item.route) !== normalizeRoute(page.path || page.pageName)
   ) {
      return { ...item, iconType: 'static' };
   }
   return {
      ...item,
      icon: item.icon || page.icon,
      iconType: item.icon ? 'static' : (page.iconType ?? 'static'),
      labelFa: page.labelFa || item.labelFa,
      labelEn: page.labelEn || item.labelEn
   };
}
