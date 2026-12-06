import {
   ConflictException,
   Injectable,
   NotFoundException
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
   isPortalItemVisibleForKyc,
   isPortalKycCheckEnabled,
   KycLevel,
   PortalLayoutSchema,
   PortalLayoutSlot,
   PortalPageMeta,
   ViewerClaims
} from '@metabase-workspace/control/contracts';
import { PortalEntity } from '../../schema/index';
import { ServiceCategoryEntity } from '../../schema/service-category.schema';
import { PortalLayoutRepository } from './portal-layout.repository';
import type {
   PortalMenuItem,
   PortalWidgetProxyAccess,
   RenderedPortalLayout,
   RenderedPortalLayoutResolution
} from '../types/portal-layout.repository.types';
import { PortalLayoutReleaseEnricher } from '../service/portal-layout-release.enricher';
import { widgetSlots } from '../helper/portal-layout-release.utils';
import { isLivePage, menuRouteState } from '../helper/portal-layout-menu.utils';
import type { MenuRouteState } from '../types/portal-layout-menu.utils.types';
import {
   actionBarAssignments,
   proxyAccess,
   widgetAssignments
} from '../helper/portal-proxy-access.utils';
import type { ProxyAccessPage } from '../types/portal-proxy-access.utils.types';
import {
   canViewPage,
   canViewPageForKyc,
   kycVisibleSchema,
   permissionVisibleSchema
} from '../policy/portal-page-access.policy';

@Injectable()
/** MongoDB-backed page layouts with menu, audience and KYC rules applied. */
export class PortalLayoutRepositoryImpl implements PortalLayoutRepository {
   constructor(
      @InjectModel(PortalEntity.name)
      private readonly model: Model<PortalEntity>,
      @InjectModel(ServiceCategoryEntity.name)
      private readonly serviceCategoryModel: Model<ServiceCategoryEntity>,
      private readonly enricher: PortalLayoutReleaseEnricher
   ) {}

   async routes(portalName: string): Promise<string[]> {
      const portal = await this.model.findOne({ portalName }).lean();
      if (!portal) throw new NotFoundException('portal_not_found');
      return portal.routes;
   }

   async exists(portalName: string, pageName: string): Promise<boolean> {
      return Boolean(
         await this.model.exists({
            portalName,
            pages: { $elemMatch: { pageName } }
         })
      );
   }

   async layout(
      portalName: string,
      pageName: string
   ): Promise<Record<string, unknown> & PortalPageMeta> {
      const page = await this.page(portalName, pageName);
      const schema = page.draftSchema as unknown as PortalLayoutSchema;
      return {
         ...schema,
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
         requiredPermissions: page.requiredPermissions ?? []
      };
   }

   async save(
      portalName: string,
      pageName: string,
      rawSchema: PortalLayoutSchema,
      meta?: Partial<PortalPageMeta>
   ): Promise<{ ok: boolean }> {
      const schema = this.normalizeSchema(rawSchema);
      const portal = await this.model.findOne({ portalName });
      if (!portal) throw new NotFoundException('portal_not_found');
      const current = portal.pages.find(page => page.pageName === pageName);
      const nextPage = {
         pageName,
         path: meta?.path ?? current?.path ?? pageName,
         category: meta?.category ?? current?.category ?? 'pages',
         icon: meta?.icon ?? current?.icon ?? 'PAGE',
         iconType:
            meta?.iconType ??
            (meta?.icon !== undefined && meta.icon !== current?.icon
               ? 'static'
               : (current?.iconType ?? 'static')),
         order: meta?.order ?? current?.order ?? 100,
         labelFa: meta?.labelFa ?? current?.labelFa ?? pageName,
         labelEn: meta?.labelEn ?? current?.labelEn ?? pageName,
         showInMenu: meta?.showInMenu ?? current?.showInMenu ?? false,
         kycVisibility:
            meta?.kycVisibility ?? current?.kycVisibility ?? 'verified',
         visibleRoles: meta?.visibleRoles ?? current?.visibleRoles ?? [],
         visibleUsers: meta?.visibleUsers ?? current?.visibleUsers ?? [],
         requiredPermissions:
            meta?.requiredPermissions ?? current?.requiredPermissions ?? [],
         draftSchema: this.schemaOnly(schema),
         publishedSchema: current?.publishedSchema ?? {},
         // A draft save must not take a live (or switched-off) page offline.
         status: current?.status ?? 'draft',
         version: current?.version ?? 1,
         widgets: this.widgets(
            this.schemaOnly(schema) as unknown as PortalLayoutSchema
         )
      };
      const route = `/${portalName}/${meta?.path ?? current?.path ?? pageName}`;
      const result = current
         ? await this.model.updateOne(
              { portalName, 'pages.pageName': pageName },
              {
                 $set: Object.fromEntries(
                    Object.entries(nextPage)
                       .filter(
                          ([key]) =>
                             key === 'draftSchema' ||
                             key === 'widgets' ||
                             (key === 'iconType' &&
                                meta?.icon !== undefined &&
                                meta.icon !== current?.icon) ||
                             meta?.[key as keyof PortalPageMeta] !== undefined
                       )
                       .map(([key, value]) => [`pages.$.${key}`, value])
                 ),
                 $inc: { 'pages.$.draftRevision': 1 },
                 $addToSet: { routes: route }
              }
           )
         : await this.model.updateOne(
              { portalName, 'pages.pageName': { $ne: pageName } },
              {
                 $push: { pages: { ...nextPage, draftRevision: 1 } },
                 $addToSet: { routes: route }
              }
           );
      if (!result.matchedCount) throw new ConflictException('page_changed');
      return { ok: true };
   }

   async menuItems(
      portalName: string,
      lang: 'fa' | 'en',
      claims: ViewerClaims | null
   ): Promise<PortalMenuItem[]> {
      const portal = await this.model.findOne({ portalName }).lean();
      const menu = await this.menuRouteState(portalName);
      const kycEnabled = isPortalKycCheckEnabled(portal ?? {}, 'layout');
      return (portal?.pages ?? [])
         .filter(
            page =>
               page.showInMenu &&
               isLivePage(page, menu) &&
               canViewPage(page, claims) &&
               canViewPageForKyc(page, kycEnabled, claims?.kycLevel ?? null)
         )
         .map(page => ({
            key: page.pageName,
            category: page.category || 'pages',
            route: page.path || page.pageName,
            widgetId: page.widgets?.[0] ?? '',
            icon: page.icon || 'PAGE',
            iconType: page.iconType ?? 'static',
            methods: [],
            queryParams: [],
            widgetVersion: '',
            rolloutMode: 'stable',
            widgetBuildUrl: '',
            rolloutChannel: 'stable',
            widgetElementTag: '',
            label:
               lang === 'en'
                  ? page.labelEn || page.pageName
                  : page.labelFa || page.pageName,
            order: page.order ?? 100
         }));
   }

   async rendered(
      portalName: string,
      pagePath: string,
      locale: 'fa' | 'en' = 'fa',
      claims: ViewerClaims | null = null,
      preview = false
   ): Promise<RenderedPortalLayout | null> {
      return (
         await this.resolveRendered(
            portalName,
            pagePath,
            locale,
            claims,
            preview
         )
      ).page;
   }

   async resolveRendered(
      portalName: string,
      pagePath: string,
      locale: 'fa' | 'en' = 'fa',
      claims: ViewerClaims | null = null,
      preview = false
   ): Promise<RenderedPortalLayoutResolution> {
      const portal = await this.model.findOne({ portalName }).lean();
      const page = portal?.pages.find(
         item => item.pageName === pagePath || item.path === pagePath
      );
      if (!page) return { page: null };
      if (
         !preview &&
         !isLivePage(page, await this.menuRouteState(portalName))
      ) {
         return { page: null };
      }
      // A preview is an authorized admin render of the draft (checked by the
      // controller), not a viewer request, so audience rules do not apply.
      if (!preview && !canViewPage(page, claims))
         return { page: null, accessError: 'page_forbidden' };

      const schema = preview ? page.draftSchema : page.publishedSchema;
      const kycEnabled = isPortalKycCheckEnabled(portal ?? {}, 'layout');
      const kycLevel = claims?.kycLevel ?? null;
      if (!preview && !canViewPageForKyc(page, kycEnabled, kycLevel)) {
         return {
            page: null,
            accessError:
               kycLevel === 'verified' ? 'kyc_level_forbidden' : 'kyc_required'
         };
      }
      const kycVerified = kycLevel === 'verified';
      const kycSchema = (
         !preview && kycEnabled
            ? kycVisibleSchema(
                 schema as unknown as PortalLayoutSchema,
                 kycLevel
              )
            : schema
      ) as PortalLayoutSchema;
      const visibleSchema = preview
         ? kycSchema
         : permissionVisibleSchema(kycSchema, claims);
      return {
         page: {
            pageName: page.pageName,
            schema: await this.enricher.enrich(visibleSchema, locale),
            version: page.version,
            status: page.status,
            kyc: {
               enabled: kycEnabled,
               verified: kycVerified,
               level: kycLevel
            }
         }
      };
   }

   private async menuRouteState(portalName: string): Promise<MenuRouteState> {
      const categories = await this.serviceCategoryModel
         .find(
            { portalName },
            { isActive: 1, 'services.route': 1, 'services.isActive': 1 }
         )
         .lean();
      return menuRouteState(categories);
   }

   async canInvokeForKyc(
      portalName: string,
      widgetId: string,
      kycLevel: KycLevel | null
   ): Promise<boolean> {
      const portal = await this.model.findOne({ portalName }).lean();
      if (!portal) return false;
      const menu = await this.menuRouteState(portalName);
      const widgetAllowed = portal.pages.some(
         page =>
            isLivePage(page, menu) &&
            widgetSlots(
               page.publishedSchema as unknown as PortalLayoutSchema
            ).some(
               slot =>
                  slot.widgetId === widgetId &&
                  isPortalItemVisibleForKyc(slot, kycLevel)
            )
      );
      return widgetAllowed;
   }

   async hasAnyPublishedWidget(
      portalName: string,
      widgetIds: readonly string[]
   ): Promise<boolean> {
      const portal = await this.model.findOne({ portalName }).lean();
      if (!portal) return false;
      const allowedWidgetIds = new Set(widgetIds);
      const menu = await this.menuRouteState(portalName);
      return portal.pages.some(
         page =>
            isLivePage(page, menu) &&
            widgetSlots(
               page.publishedSchema as unknown as PortalLayoutSchema
            ).some(
               slot =>
                  slot.widgetId !== undefined &&
                  allowedWidgetIds.has(slot.widgetId)
            )
      );
   }

   async widgetProxyAccess(
      portalName: string,
      widgetIds: readonly string[],
      claims: ViewerClaims | null
   ): Promise<PortalWidgetProxyAccess> {
      const live = await this.livePages(portalName);
      return proxyAccess(
         widgetIds.length ? widgetAssignments(live.pages, widgetIds) : [],
         live.kycEnabled,
         claims
      );
   }

   async actionBarProxyAccess(
      portalName: string,
      serviceKey: string,
      path: string,
      claims: ViewerClaims | null
   ): Promise<PortalWidgetProxyAccess> {
      const live = await this.livePages(portalName);
      return proxyAccess(
         actionBarAssignments(live.pages, serviceKey, path),
         live.kycEnabled,
         claims
      );
   }

   private async livePages(
      portalName: string
   ): Promise<{ pages: ProxyAccessPage[]; kycEnabled: boolean }> {
      const portal = await this.model.findOne({ portalName }).lean();
      if (!portal) return { pages: [], kycEnabled: false };
      const menu = await this.menuRouteState(portalName);
      return {
         pages: portal.pages.filter(page => isLivePage(page, menu)),
         kycEnabled: isPortalKycCheckEnabled(portal, 'proxy')
      };
   }

   async assign(
      portalName: string,
      pageName: string,
      sectionId: string,
      slotId: string,
      widgetId: string
   ): Promise<{ ok: boolean }> {
      const schema = (await this.layout(
         portalName,
         pageName
      )) as unknown as PortalLayoutSchema;
      const section = schema.sections.find(
         item => item.sectionId === sectionId && item.type === 'widgets'
      );
      if (!section) throw new NotFoundException('section_not_found');
      const slots = (section.items ?? []).filter(
         (item): item is PortalLayoutSlot => item.type === 'slot'
      );
      const slot = slots.find(item => item.slotId === slotId);
      if (!slot) throw new NotFoundException('slot_not_found');
      slot.widgetId = widgetId;
      section.items = slots;
      return this.save(portalName, pageName, schema);
   }

   async publish(
      portalName: string,
      pageName: string
   ): Promise<{ ok: boolean; version: number }> {
      const portal = await this.model.findOne({ portalName });
      if (!portal) throw new NotFoundException('portal_not_found');
      const page = portal.pages.find(item => item.pageName === pageName);
      if (!page) throw new NotFoundException('page_not_found');
      if (!Object.keys(page.draftSchema).length)
         throw new ConflictException('empty_layout');
      const widgets = this.widgets(
         page.draftSchema as unknown as PortalLayoutSchema
      );
      const result = await this.model.updateOne(
         {
            portalName,
            pages: {
               $elemMatch: {
                  pageName,
                  version: page.version,
                  draftRevision: page.draftRevision ?? null
               }
            }
         },
         {
            $set: {
               'pages.$.publishedSchema': page.draftSchema,
               'pages.$.status': 'published',
               'pages.$.widgets': widgets
            },
            $inc: { 'pages.$.version': 1 }
         }
      );
      if (!result.matchedCount) throw new ConflictException('page_changed');

      const route = page.path || page.pageName;
      await this.serviceCategoryModel.updateMany(
         { portalName, 'services.route': route },
         { $set: { 'services.$[elem].isActive': true } },
         { arrayFilters: [{ 'elem.route': route }] }
      );

      return { ok: true, version: page.version + 1 };
   }

   private async page(portalName: string, pageName: string) {
      const portal = await this.model.findOne({ portalName }).lean();
      const page = portal?.pages.find(item => item.pageName === pageName);
      if (!page) throw new NotFoundException('page_not_found');
      return page;
   }

   private widgets(schema: PortalLayoutSchema): string[] {
      return [
         ...new Set(
            widgetSlots(schema)
               .map(slot => slot.widgetId ?? '')
               .filter(Boolean)
         )
      ];
   }

   private schemaOnly(schema: PortalLayoutSchema): Record<string, unknown> {
      return {
         layout: schema.layout,
         sections: schema.sections,
         ...(schema.backgroundImage === undefined
            ? {}
            : { backgroundImage: schema.backgroundImage }),
         ...(schema.backgroundColor === undefined
            ? {}
            : { backgroundColor: schema.backgroundColor }),
         ...(schema.fullBleed === undefined
            ? {}
            : { fullBleed: schema.fullBleed }),
         ...(schema.padding === undefined ? {} : { padding: schema.padding }),
         ...(schema.actionBar === undefined
            ? {}
            : { actionBar: schema.actionBar })
      };
   }

   private normalizeSchema(schema: PortalLayoutSchema): PortalLayoutSchema {
      return {
         ...schema,
         sections: schema.sections.map(section => ({
            ...section,
            direction:
               section.direction ??
               ((section.items?.length ?? 0) > 1 ? 'horizontal' : 'vertical')
         }))
      };
   }
}
