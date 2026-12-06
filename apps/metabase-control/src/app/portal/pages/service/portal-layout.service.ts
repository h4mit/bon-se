import {
   BadRequestException,
   Injectable,
   NotFoundException
} from '@nestjs/common';
import {
   type PortalLayoutSchema,
   type SupportedLocale
} from '@metabase-workspace/control/contracts';
import { PortalLayoutRepository } from '../repository/portal-layout.repository';
import { PortalPageAdminRepository } from '../repository/portal-page-admin.repository';
import { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { serviceCategoryCachePrefix } from '../../service-hub/helper/service-category-cache';
import { RouteMetaRepository } from '../../routing/repository/route-meta.repository';
import { ReferenceConsistencyRepository } from '../../../shared/reference-consistency/repository/reference-consistency.repository';
import {
   pageReferenceKey,
   widgetReferenceKey
} from '../../../shared/reference-consistency/helper/reference-resource-key';
import { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';

@Injectable()
export class PortalLayoutService {
   constructor(
      private readonly layouts: PortalLayoutRepository,
      private readonly pages: PortalPageAdminRepository,
      private readonly routeMeta: RouteMetaRepository,
      private readonly releases: WidgetReleaseRepository,
      private readonly consistency: ReferenceConsistencyRepository,
      private readonly cache: RedisJsonCacheService
   ) {}

   listPages(portalName: string): unknown {
      return this.pages.list(portalName);
   }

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

   getLayout(portalName: string, pageName: string): unknown {
      return this.layouts.layout(portalName, pageName);
   }

   async deletePage(portalName: string, pageName: string): Promise<unknown> {
      await this.consistency.deleteAtomic(
         pageReferenceKey(portalName, pageName),
         async () => {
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
               await this.pages.delete(portalName, pageName);
            }
            await this.routeMeta.deletePage(portalName, pageName);
         }
      );
      await this.invalidate(portalName);
      return { ok: true };
   }

   async upsertRouteMeta(
      portalName: string,
      lang: SupportedLocale,
      pageName: string,
      path: string,
      metaJson: Record<string, unknown>
   ): Promise<void> {
      await this.consistency.withActive(
         [pageReferenceKey(portalName, pageName)],
         async () => {
            if (!(await this.layouts.exists(portalName, pageName))) {
               throw new NotFoundException('page_not_found');
            }
            await this.routeMeta.upsert(
               { portalName, lang, pageName },
               path,
               metaJson
            );
         }
      );
   }

   async setMenuVisibility(
      portalName: string,
      pageName: string,
      showInMenu: boolean
   ): Promise<unknown> {
      await this.consistency.withActive(
         [pageReferenceKey(portalName, pageName)],
         () => this.pages.setMenuVisibility(portalName, pageName, showInMenu)
      );
      await this.invalidate(portalName);
      return { ok: true };
   }

   async setActive(
      portalName: string,
      pageName: string,
      isActive: boolean
   ): Promise<unknown> {
      await this.consistency.withActive(
         [pageReferenceKey(portalName, pageName)],
         () => this.pages.setActive(portalName, pageName, isActive)
      );
      await this.invalidate(portalName);
      return { ok: true };
   }

   async save(
      portalName: string,
      pageName: string,
      schema: PortalLayoutSchema,
      metadata: object
   ): Promise<unknown> {
      const result = await this.consistency.withResourceWrite(
         pageReferenceKey(portalName, pageName),
         () =>
            Promise.resolve(layoutReferenceKeys(portalName, pageName, schema)),
         async () => {
            await this.assertPathChangeAllowed(portalName, pageName, metadata);
            await this.assertLayoutReferences(portalName, schema);
            return this.layouts.save(portalName, pageName, schema, metadata);
         }
      );
      await this.invalidate(portalName);
      return result;
   }

   async assignWidget(
      portalName: string,
      pageName: string,
      sectionId: string,
      slotId: string,
      widgetId: string
   ): Promise<unknown> {
      return this.consistency.withActive(
         [pageReferenceKey(portalName, pageName), widgetReferenceKey(widgetId)],
         async () => {
            if (!(await this.releases.exists(widgetId)))
               throw new BadRequestException('page_widget_not_found');
            return this.layouts.assign(
               portalName,
               pageName,
               sectionId,
               slotId,
               widgetId
            );
         }
      );
   }

   async publish(portalName: string, pageName: string): Promise<unknown> {
      let schema: PortalLayoutSchema | undefined;
      const result = await this.consistency.withResolvedActive(
         [pageReferenceKey(portalName, pageName)],
         async () => {
            schema = (await this.layouts.layout(
               portalName,
               pageName
            )) as unknown as PortalLayoutSchema;
            return layoutReferenceKeys(portalName, pageName, schema);
         },
         async () => {
            if (!schema) throw new BadRequestException('invalid_page');
            await this.assertLayoutReferences(portalName, schema);
            return this.layouts.publish(portalName, pageName);
         }
      );
      await this.invalidate(portalName);
      return result;
   }

   /** Drops the cached service menus, which list published pages. */
   async invalidate(portalName: string): Promise<void> {
      await this.cache
         .deletePrefix(serviceCategoryCachePrefix(portalName))
         .catch(() => undefined);
   }

   private async assertLayoutReferences(
      portalName: string,
      schema: PortalLayoutSchema
   ): Promise<void> {
      const pages = await this.pages.list(portalName);
      const pageNames = new Set(pages.map(page => String(page['pageName'])));
      for (const target of actionBarPageNames(schema)) {
         if (!pageNames.has(target))
            throw new BadRequestException('page_action_target_not_found');
      }
      for (const widgetId of layoutWidgetIds(schema)) {
         if (!(await this.releases.exists(widgetId)))
            throw new BadRequestException('page_widget_not_found');
      }
   }

   private async assertPathChangeAllowed(
      portalName: string,
      pageName: string,
      metadata: object
   ): Promise<void> {
      const proposedPath = valuePath(metadata);
      if (proposedPath !== undefined) {
         const pages = await this.pages.list(portalName);
         const page = pages.find(item => item['pageName'] === pageName);
         const currentPath =
            typeof page?.['path'] === 'string'
               ? normalizeRoute(page['path'])
               : pageName;
         if (
            page &&
            currentPath !== normalizeRoute(proposedPath) &&
            (await this.pages.isPageInServiceMenu(portalName, [
               pageName,
               currentPath
            ]))
         ) {
            throw new BadRequestException('page_used_in_service_menu');
         }
      }
   }
}

function valuePath(metadata: object): string | undefined {
   if (!('path' in metadata) || typeof metadata.path !== 'string') {
      return undefined;
   }
   return metadata.path;
}

function normalizeRoute(value: string): string {
   return value.replace(/^\/+|\/+$/g, '');
}

function layoutReferenceKeys(
   portalName: string,
   pageName: string,
   schema: PortalLayoutSchema
): string[] {
   const pageNames = actionBarPageNames(schema);
   const widgetIds = layoutWidgetIds(schema);
   return [
      pageReferenceKey(portalName, pageName),
      ...pageNames.map(target => pageReferenceKey(portalName, target)),
      ...widgetIds.map(widgetReferenceKey)
   ];
}

function actionBarPageNames(schema: PortalLayoutSchema): string[] {
   return [
      schema.actionBar?.logo?.pageName,
      schema.actionBar?.left?.pageName,
      schema.actionBar?.right?.pageName
   ].filter((value): value is string => Boolean(value));
}

function layoutWidgetIds(schema: PortalLayoutSchema): string[] {
   return schema.sections.flatMap(section =>
      (section.items ?? []).flatMap(item =>
         item.type === 'slot' && item.widgetId ? [item.widgetId] : []
      )
   );
}
