import { BadRequestException, Injectable } from '@nestjs/common';
import { AdministrativeHistoryService } from '../../../shared/administrative-operation/service/administrative-history.service';
import type { AdministrativeActor } from '../../../shared/administrative-operation/types/administrative-operation.types';
import { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { ReferenceConsistencyRepository } from '../../../shared/reference-consistency/repository/reference-consistency.repository';
import { pageReferenceKey } from '../../../shared/reference-consistency/helper/reference-resource-key';
import { RouteMetaRepository } from '../../routing/repository/route-meta.repository';
import { serviceCategoryCachePrefix } from '../../service-hub/helper/service-category-cache';
import { PortalPageAdminRepository } from '../repository/portal-page-admin.repository';

@Injectable()
export class PageCatalogService {
   constructor(
      private readonly pages: PortalPageAdminRepository,
      private readonly routeMeta: RouteMetaRepository,
      private readonly consistency: ReferenceConsistencyRepository,
      private readonly cache: RedisJsonCacheService,
      private readonly history: AdministrativeHistoryService
   ) {}

   /** URL identifiers (page name and path) of an existing page, if any. */
   async pageIdentifiers(
      portalName: string,
      pageName: string
   ): Promise<string[] | null> {
      const pages = await this.pages.list(portalName);
      const page = pages.find(item => item['pageName'] === pageName);
      if (!page) return null;
      return [page['pageName'], page['path']]
         .filter((value): value is string => typeof value === 'string')
         .map(value => value.replace(/^\/+|\/+$/g, ''))
         .filter(Boolean);
   }

   async deletePage(
      actor: AdministrativeActor,
      portalName: string,
      pageName: string,
      expectedDraftRevision: string
   ): Promise<unknown> {
      await this.consistency.deleteAtomic(
         pageReferenceKey(portalName, pageName),
         async session => {
            const identifiers = await this.pageIdentifiers(
               portalName,
               pageName
            );
            if (identifiers) {
               if (
                  await this.pages.isPageInServiceMenu(portalName, identifiers)
               ) {
                  throw new BadRequestException('page_used_in_service_menu');
               }
               if (await this.pages.isPageInActionBar(portalName, pageName)) {
                  throw new BadRequestException('page_used_in_action_bar');
               }
               await this.pages.delete(
                  portalName,
                  pageName,
                  expectedDraftRevision
               );
            }
            await this.routeMeta.deletePage(portalName, pageName);
            if (identifiers)
               await this.history.recordPage(
                  session,
                  actor,
                  'page.delete',
                  portalName,
                  pageName,
                  expectedDraftRevision
               );
         }
      );
      await this.invalidate(portalName);
      return { ok: true };
   }

   async setField(
      actor: AdministrativeActor,
      portalName: string,
      pageName: string,
      field: 'setMenuVisibility' | 'setActive',
      value: boolean,
      draftRevision: string
   ): Promise<{ ok: true }> {
      await this.consistency.withActive(
         [pageReferenceKey(portalName, pageName)],
         async session => {
            await this.pages[field](portalName, pageName, value, draftRevision);
            await this.history.recordPage(
               session,
               actor,
               field === 'setActive'
                  ? 'page.set-active'
                  : 'page.set-visibility',
               portalName,
               pageName,
               draftRevision
            );
         }
      );
      await this.invalidate(portalName);
      return { ok: true };
   }

   /** Drops the cached service menus, which list published pages. */
   async invalidate(portalName: string): Promise<void> {
      await this.cache
         .deletePrefix(serviceCategoryCachePrefix(portalName))
         .catch(() => undefined);
   }
}
