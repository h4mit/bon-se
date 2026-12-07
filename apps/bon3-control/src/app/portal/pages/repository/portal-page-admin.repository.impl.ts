import { currentDraft, updateDraftField } from '../helper/page-catalog-draft';
import { isDeepStrictEqual } from 'node:util';
import {
   ConflictException,
   Injectable,
   NotFoundException
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { PortalEntity, ServiceCategoryEntity } from '../../schema/index';
import { PortalPageAdminRepository } from './portal-page-admin.repository';
import { draftMatch, draftToken } from '../helper/page-draft-revision';

@Injectable()
export class PortalPageAdminRepositoryImpl implements PortalPageAdminRepository {
   constructor(
      @InjectModel(PortalEntity.name)
      private readonly model: Model<PortalEntity>,
      @InjectModel(ServiceCategoryEntity.name)
      private readonly serviceCategoryModel: Model<ServiceCategoryEntity>
   ) {}

   async list(portalName: string): Promise<Record<string, unknown>[]> {
      const portal = await this.model.findOne({ portalName }).lean();
      if (!portal) throw new NotFoundException('portal_not_found');
      return (portal.pages ?? [])
         .map(page => ({
            pageName: page.pageName,
            path: page.path,
            category: page.category,
            icon: page.icon,
            iconType: page.iconType ?? 'static',
            order: page.order,
            labelFa: page.labelFa,
            labelEn: page.labelEn,
            showInMenu: page.showInMenu,
            kycVisibility: page.kycVisibility ?? 'verified',
            visibleRoles: page.visibleRoles ?? [],
            visibleUsers: page.visibleUsers ?? [],
            requiredPermissions: page.requiredPermissions ?? [],
            status: page.status,
            version: page.version,
            draftRevision: draftToken(page),
            hasUnpublishedChanges:
               page.status !== 'draft' &&
               !isDeepStrictEqual(page.draftSchema, page.publishedSchema),
            widgets: page.widgets ?? [],
            sections: layoutSections(page.draftSchema)
         }))
         .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
   }

   async delete(
      portalName: string,
      pageName: string,
      expectedDraftRevision: string
   ): Promise<void> {
      const page = await currentDraft(
         this.model,
         portalName,
         pageName,
         expectedDraftRevision
      );
      const match = draftMatch(page);
      const result = await this.model.updateOne(
         { portalName, pages: { $elemMatch: match } },
         { $pull: { pages: match } }
      );
      if (!result.matchedCount) throw new ConflictException('page_changed');
   }

   async isPageInServiceMenu(
      portalName: string,
      pageIdentifiers: readonly string[]
   ): Promise<boolean> {
      const routes = [
         ...new Set(
            pageIdentifiers
               .map(identifier => identifier.replace(/^\/+|\/+$/g, ''))
               .filter(Boolean)
               .map(escapeRegExp)
         )
      ];
      if (routes.length === 0) return false;
      return (
         (await this.serviceCategoryModel.exists({
            portalName,
            'services.route': {
               $regex: new RegExp(`^/?(?:${routes.join('|')})(?:/|$)`)
            }
         })) !== null
      );
   }

   async isPageInActionBar(
      portalName: string,
      pageName: string
   ): Promise<boolean> {
      return (
         (await this.model.exists({
            portalName,
            pages: {
               $elemMatch: {
                  pageName: { $ne: pageName },
                  $or: [
                     { 'draftSchema.actionBar.logo.pageName': pageName },
                     { 'draftSchema.actionBar.left.pageName': pageName },
                     { 'draftSchema.actionBar.right.pageName': pageName },
                     { 'publishedSchema.actionBar.logo.pageName': pageName },
                     { 'publishedSchema.actionBar.left.pageName': pageName },
                     { 'publishedSchema.actionBar.right.pageName': pageName }
                  ]
               }
            }
         })) !== null
      );
   }

   async setMenuVisibility(
      portalName: string,
      pageName: string,
      showInMenu: boolean,
      expectedDraftRevision: string
   ): Promise<void> {
      await updateDraftField(
         this.model,
         portalName,
         pageName,
         expectedDraftRevision,
         { 'pages.$.showInMenu': showInMenu }
      );
   }

   async setActive(
      portalName: string,
      pageName: string,
      isActive: boolean,
      expectedDraftRevision: string
   ): Promise<void> {
      const page = await updateDraftField(
         this.model,
         portalName,
         pageName,
         expectedDraftRevision,
         { 'pages.$.status': isActive ? 'published' : 'inactive' }
      );

      const route = page.path || page.pageName;
      await this.serviceCategoryModel.updateMany(
         { portalName, 'services.route': route },
         { $set: { 'services.$[elem].isActive': isActive } },
         { arrayFilters: [{ 'elem.route': route }] }
      );
   }

   async isWidgetInUse(widgetId: string): Promise<boolean> {
      return (
         (await this.model.exists({
            $or: [
               { 'pages.widgets': widgetId },
               { 'pages.draftSchema.sections.items.widgetId': widgetId },
               { 'pages.publishedSchema.sections.items.widgetId': widgetId }
            ]
         })) !== null
      );
   }

   async isAuthenticationWidgetInUse(widgetId: string): Promise<boolean> {
      return (await this.model.exists({ authWidgetId: widgetId })) !== null;
   }
}

function escapeRegExp(value: string): string {
   return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function layoutSections(schema: unknown): unknown[] {
   if (!schema || typeof schema !== 'object' || !('sections' in schema)) {
      return [];
   }
   const sections = (schema as { sections?: unknown }).sections;
   return Array.isArray(sections) ? sections : [];
}
