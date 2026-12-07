import {
   BadRequestException,
   Injectable,
   NotFoundException
} from '@nestjs/common';
import {
   type PortalLayoutSchema,
   type PortalPageMeta,
   type SavedPageDraft,
   type PublishedPageDraft,
   type SupportedLocale
} from '@bon3/control-contracts';
import { PortalLayoutRepository } from '../repository/portal-layout.repository';
import { PortalPageAdminRepository } from '../repository/portal-page-admin.repository';
import { PageCatalogService } from './page-catalog.service';
import { RouteMetaRepository } from '../../routing/repository/route-meta.repository';
import { ReferenceConsistencyRepository } from '../../../shared/reference-consistency/repository/reference-consistency.repository';
import {
   pageReferenceKey,
   widgetReferenceKey
} from '../../../shared/reference-consistency/helper/reference-resource-key';
import {
   actionBarPageNames,
   layoutReferenceKeys,
   layoutWidgetIds,
   normalizeRoute,
   valuePath
} from '../helper/layout-references';
import type { AdministrativeActor } from '../../../shared/administrative-operation/types/administrative-operation.types';
import { AdministrativeHistoryService } from '../../../shared/administrative-operation/service/administrative-history.service';
import { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';

@Injectable()
export class PortalLayoutService {
   constructor(
      private readonly layouts: PortalLayoutRepository,
      private readonly pages: PortalPageAdminRepository,
      private readonly routeMeta: RouteMetaRepository,
      private readonly releases: WidgetReleaseRepository,
      private readonly consistency: ReferenceConsistencyRepository,
      private readonly catalog: PageCatalogService,
      private readonly history: AdministrativeHistoryService
   ) {}

   listPages(portalName: string): unknown {
      return this.pages.list(portalName);
   }

   pageIdentifiers(
      portalName: string,
      pageName: string
   ): Promise<string[] | null> {
      return this.catalog.pageIdentifiers(portalName, pageName);
   }

   getLayout(portalName: string, pageName: string): unknown {
      return this.layouts.layout(portalName, pageName);
   }

   async upsertRouteMeta(
      actor: AdministrativeActor,
      portalName: string,
      lang: SupportedLocale,
      pageName: string,
      path: string,
      metaJson: Record<string, unknown>
   ): Promise<void> {
      await this.consistency.withActive(
         [pageReferenceKey(portalName, pageName)],
         async session => {
            if (!(await this.layouts.exists(portalName, pageName))) {
               throw new NotFoundException('page_not_found');
            }
            await this.routeMeta.upsert(
               { portalName, lang, pageName },
               path,
               metaJson
            );
            await this.history.recordPage(
               session,
               actor,
               'page.update-route',
               portalName,
               pageName
            );
         }
      );
   }

   async save(
      actor: AdministrativeActor,
      portalName: string,
      pageName: string,
      schema: PortalLayoutSchema,
      metadata: Partial<PortalPageMeta>,
      expectedDraftRevision: string | null
   ): Promise<SavedPageDraft> {
      const result = await this.consistency.withResourceWrite(
         pageReferenceKey(portalName, pageName),
         () =>
            Promise.resolve(layoutReferenceKeys(portalName, pageName, schema)),
         async session => {
            await this.assertPathChangeAllowed(portalName, pageName, metadata);
            await this.assertLayoutReferences(portalName, schema);
            const saved = await this.layouts.save(
               portalName,
               pageName,
               schema,
               expectedDraftRevision,
               metadata
            );
            await this.history.recordPage(
               session,
               actor,
               expectedDraftRevision === null ? 'page.create' : 'page.update',
               portalName,
               pageName,
               expectedDraftRevision
            );
            return saved;
         }
      );
      await this.catalog.invalidate(portalName);
      return result;
   }

   async assignWidget(
      actor: AdministrativeActor,
      portalName: string,
      pageName: string,
      sectionId: string,
      slotId: string,
      widgetId: string,
      expectedDraftRevision: string
   ): Promise<SavedPageDraft> {
      return this.consistency.withActive(
         [pageReferenceKey(portalName, pageName), widgetReferenceKey(widgetId)],
         async session => {
            if (!(await this.releases.exists(widgetId)))
               throw new BadRequestException('page_widget_not_found');
            const saved = await this.layouts.assign(
               portalName,
               pageName,
               sectionId,
               slotId,
               widgetId,
               expectedDraftRevision
            );
            await this.history.recordPage(
               session,
               actor,
               'page.assign-widget',
               portalName,
               pageName,
               expectedDraftRevision
            );
            return saved;
         }
      );
   }

   async publish(
      actor: AdministrativeActor,
      portalName: string,
      pageName: string,
      expectedDraftRevision: string
   ): Promise<PublishedPageDraft> {
      let schema: PortalLayoutSchema | undefined;
      const result = await this.consistency.withResolvedActive(
         [pageReferenceKey(portalName, pageName)],
         async () => {
            schema = await this.layouts.layout(portalName, pageName);
            return layoutReferenceKeys(portalName, pageName, schema);
         },
         async session => {
            if (!schema) throw new BadRequestException('invalid_page');
            await this.assertLayoutReferences(portalName, schema);
            const saved = await this.layouts.publish(
               portalName,
               pageName,
               expectedDraftRevision
            );
            await this.history.recordPage(
               session,
               actor,
               'page.publish',
               portalName,
               pageName,
               expectedDraftRevision
            );
            return saved;
         }
      );
      await this.catalog.invalidate(portalName);
      return result;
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
