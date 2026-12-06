import type { OperationResult } from '../types/service-category.facade.types';
import { Injectable } from '@nestjs/common';
import { type ServiceCategoryEntity } from '../../schema/index';
import { type ServiceCategoryDto } from '../dto/service-hub.dto';
import { ServiceCategoryRepository } from '../repository/service-category.repository';
import type { ServiceCategoryPayload } from '../types/service-category.repository.types';
import { WidgetBindingRepository } from '../../widget-releases/repository/widget-binding.repository';
import { WidgetVersionRepository } from '../../../widgets/repository/widget-version.repository';
import { PortalPageAdminRepository } from '../../pages/repository/portal-page-admin.repository';
import { ServiceContractRepository } from '../../../widgets/repository/service-contract.repository';
import { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';
import { serviceCategoryCachePrefix } from '../helper/service-category-cache';
import { ApplicationError } from '../../../shared/errors/application-error';
import { ReferenceConsistencyRepository } from '../../../shared/reference-consistency/repository/reference-consistency.repository';
import {
   pageReferenceKey,
   widgetReferenceKey
} from '../../../shared/reference-consistency/helper/reference-resource-key';
import { serviceMenuPage } from '../helper/service-menu-page';

@Injectable()
export class ServiceCategoryFacade {
   constructor(
      private readonly categories: ServiceCategoryRepository,
      private readonly widgetVersions: WidgetVersionRepository,
      private readonly bindings: WidgetBindingRepository,
      private readonly services: ServiceContractRepository,
      private readonly pages: PortalPageAdminRepository,
      private readonly consistency: ReferenceConsistencyRepository,
      private readonly cache: RedisJsonCacheService
   ) {}

   list(portalName: string): Promise<ServiceCategoryEntity[]> {
      return this.categories.listAll(portalName);
   }

   async save(
      portalName: string,
      key: string,
      dto: ServiceCategoryDto
   ): Promise<OperationResult> {
      const payload = this.toPayload(dto, key);
      await this.consistency.withResolvedActive(
         [],
         () => this.serviceMenuReferenceKeys(portalName, payload),
         async () => {
            await this.prepareServices(portalName, payload);
            await this.categories.upsert(portalName, key, payload);
         }
      );
      await this.invalidate(portalName);
      return { ok: true };
   }

   async remove(portalName: string, key: string): Promise<OperationResult> {
      const ok = await this.categories.delete(portalName, key);
      await this.invalidate(portalName);
      return { ok };
   }

   async setActive(
      portalName: string,
      key: string,
      isActive: boolean
   ): Promise<OperationResult> {
      await this.categories.setActive(portalName, key, isActive);
      await this.invalidate(portalName);
      return { ok: true };
   }

   private async prepareServices(
      portalName: string,
      payload: ServiceCategoryPayload
   ): Promise<void> {
      const validServices: typeof payload.services = [];
      for (const service of payload.services) {
         if (service.serviceKey) {
            await this.services.get(service.serviceKey);
         }
         const isValid = await this.checkPageExists(portalName, service.route);
         if (!isValid) {
            throw new ApplicationError(
               'service_menu_page_required',
               'bad_request'
            );
         }
         if (service.widgetVersion) {
            await this.widgetVersions.set(
               service.widgetId,
               service.widgetVersion
            );
         }
         await this.bindings.upsert({
            portalName,
            widgetId: service.widgetId,
            serviceId: service.key,
            methods: service.methods,
            queryParams: service.queryParams,
            intentActions: []
         });
         validServices.push(service);
      }
      payload.services = validServices;
   }

   private async checkPageExists(
      portalName: string,
      route: string
   ): Promise<boolean> {
      const normalizedRoute = route.replace(/^\/+/, '');
      if (normalizedRoute.startsWith('services/')) return true;
      const pages = await this.pages.list(portalName);
      return serviceMenuPage(pages, normalizedRoute)?.status === 'published';
   }

   private async serviceMenuReferenceKeys(
      portalName: string,
      payload: ServiceCategoryPayload
   ): Promise<string[]> {
      const pages = await this.pages.list(portalName);
      return payload.services.flatMap(service => {
         const page = serviceMenuPage(pages, service.route);
         return [
            ...(page?.['pageName']
               ? [pageReferenceKey(portalName, String(page['pageName']))]
               : []),
            ...(service.widgetId ? [widgetReferenceKey(service.widgetId)] : [])
         ];
      });
   }

   private toPayload(
      dto: ServiceCategoryDto,
      key: string
   ): ServiceCategoryPayload {
      return {
         key,
         icon: dto.icon,
         labelFa: dto.labelFa,
         labelEn: dto.labelEn,
         isActive: dto.isActive ?? true,
         order: dto.order ?? 100,
         services: (dto.services ?? []).map(service => ({
            key: service.key,
            route: service.route,
            widgetId: service.widgetId,
            serviceKey: service.serviceKey ?? '',
            icon: service.icon,
            labelFa: service.labelFa,
            labelEn: service.labelEn,
            rolloutMode: service.rolloutMode ?? 'stable',
            widgetVersion: service.widgetVersion ?? '',
            widgetBuildUrl: service.widgetBuildUrl ?? '',
            widgetElementTag: service.widgetElementTag ?? '',
            methods: service.methods ?? [],
            queryParams: service.queryParams ?? [],
            visibleRoles: service.visibleRoles ?? [],
            visibleUsers: service.visibleUsers ?? [],
            requiredPermissions: service.requiredPermissions ?? [],
            channels: service.channels ?? [],
            isActive: service.isActive ?? true,
            isDisabled: service.isDisabled ?? false,
            isComingSoon: service.isComingSoon ?? false,
            order: service.order ?? 100
         }))
      };
   }

   private async invalidate(portalName: string): Promise<void> {
      await this.cache
         .deletePrefix(serviceCategoryCachePrefix(portalName))
         .catch(() => undefined);
   }
}
