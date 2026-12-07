import { Logger, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ObservabilityModule } from '../observability/observability.module';
import { ServiceRegistryModule } from '../service-registry/service-registry.module';
import { SharedModule } from '../shared/shared.module';
import { WidgetsModule } from '../widgets/widgets.module';
import { PortalActivityRepository } from './activity/repository/portal-activity.repository';
import { PortalActivityRepositoryImpl } from './activity/repository/portal-activity.repository.impl';
import { PortalAccessService } from './catalog/service/portal-access.service';
import { PortalCatalogAdminController } from './catalog/controller/portal-catalog.admin.controller';
import { PortalCatalogRepository } from './catalog/repository/portal-catalog.repository';
import { PortalCatalogRepositoryImpl } from './catalog/repository/portal-catalog.repository.impl';
import { PortalCatalogService } from './catalog/service/portal-catalog.service';
import {
   PortalConfigController,
   PortalDomainController
} from './catalog/controller/portal-config.controller';
import { PortalRuntimeConfigService } from './catalog/service/portal-runtime-config.service';
import { ChannelAccessService } from './channels/service/channel-access.service';
import { ChannelAdminController } from './channels/controller/channel.admin.controller';
import { ChannelRepository } from './channels/repository/channel.repository';
import { ChannelRepositoryImpl } from './channels/repository/channel.repository.impl';
import { PortalResolverGuard } from './common/guard/portal-resolver.guard';
import { IntentRepository } from './intents/repository/intent.repository';
import { IntentRepositoryImpl } from './intents/repository/intent.repository.impl';
import { PortalIntentController } from './intents/controller/portal-intent.controller';
import { PageCatalogService } from './pages/service/page-catalog.service';
import { PagePreviewTokenService } from './pages/service/page-preview-token.service';
import { PageDraftAdminController } from './pages/controller/page-draft.admin.controller';
import { PageCatalogAdminController } from './pages/controller/page-catalog.admin.controller';
import { PortalLayoutAdminController } from './pages/controller/portal-layout.admin.controller';
import { PortalLayoutReleaseEnricher } from './pages/service/portal-layout-release.enricher';
import { PortalLayoutRepository } from './pages/repository/portal-layout.repository';
import { PortalLayoutRepositoryImpl } from './pages/repository/portal-layout.repository.impl';
import { PortalLayoutService } from './pages/service/portal-layout.service';
import { PortalPageAdminRepository } from './pages/repository/portal-page-admin.repository';
import { PortalPageAdminRepositoryImpl } from './pages/repository/portal-page-admin.repository.impl';
import { PortalPageController } from './pages/controller/portal-page.controller';
import { PortalRouterController } from './routing/controller/portal.router.controller';
import { PublicAssetController } from './routing/controller/public-asset.controller';
import { RouteMetaRepository } from './routing/repository/route-meta.repository';
import { RouteMetaRepositoryImpl } from './routing/repository/route-meta.repository.impl';
import {
   AnalyticsEntity,
   AnalyticsSchema,
   ChannelEntity,
   ChannelSchema,
   IntentEntity,
   IntentSchema,
   PortalEntity,
   PortalSchema,
   RouteMetaEntity,
   RouteMetaSchema,
   ServiceCategoryEntity,
   ServiceCategorySchema,
   WidgetBindingEntity,
   WidgetBindingSchema
} from './schema/index';
import { ServiceCategoryAdminController } from './service-hub/controller/service-category.admin.controller';
import { ServiceCategoryController } from './service-hub/controller/service-category.controller';
import { ServiceCategoryFacade } from './service-hub/facade/service-category.facade';
import { ServiceCategoryRepository } from './service-hub/repository/service-category.repository';
import { ServiceCategoryRepositoryImpl } from './service-hub/repository/service-category.repository.impl';
import { ServiceMenuService } from './service-hub/service/service-menu.service';
import { TabularFileController } from './tabular-files/controller/tabular-file.controller';
import { TabularFileService } from './tabular-files/service/tabular-file.service';
import { WidgetBindingRepository } from './widget-releases/repository/widget-binding.repository';
import { WidgetBindingRepositoryImpl } from './widget-releases/repository/widget-binding.repository.impl';
import { WidgetReleaseAdminController } from './widget-releases/controller/widget-release.admin.controller';
import { WidgetReleaseService } from './widget-releases/service/widget-release.service';

@Module({
   imports: [
      MongooseModule.forFeature([
         { name: AnalyticsEntity.name, schema: AnalyticsSchema },
         { name: ChannelEntity.name, schema: ChannelSchema },
         { name: IntentEntity.name, schema: IntentSchema },
         { name: PortalEntity.name, schema: PortalSchema },
         { name: RouteMetaEntity.name, schema: RouteMetaSchema },
         { name: ServiceCategoryEntity.name, schema: ServiceCategorySchema },
         { name: WidgetBindingEntity.name, schema: WidgetBindingSchema }
      ]),
      ObservabilityModule,
      ServiceRegistryModule,
      SharedModule,
      WidgetsModule
   ],
   controllers: [
      ChannelAdminController,
      PageCatalogAdminController,
      PageDraftAdminController,
      PortalCatalogAdminController,
      PortalConfigController,
      PortalDomainController,
      PortalIntentController,
      PortalLayoutAdminController,
      PortalPageController,
      PortalRouterController,
      PublicAssetController,
      ServiceCategoryAdminController,
      ServiceCategoryController,
      TabularFileController,
      WidgetReleaseAdminController
   ],
   providers: [
      { provide: APP_GUARD, useClass: PortalResolverGuard },
      { provide: ChannelRepository, useClass: ChannelRepositoryImpl },
      { provide: IntentRepository, useClass: IntentRepositoryImpl },
      {
         provide: PortalActivityRepository,
         useClass: PortalActivityRepositoryImpl
      },
      {
         provide: PortalCatalogRepository,
         useClass: PortalCatalogRepositoryImpl
      },
      {
         provide: PortalLayoutRepository,
         useClass: PortalLayoutRepositoryImpl
      },
      {
         provide: PortalPageAdminRepository,
         useClass: PortalPageAdminRepositoryImpl
      },
      { provide: RouteMetaRepository, useClass: RouteMetaRepositoryImpl },
      {
         provide: ServiceCategoryRepository,
         useClass: ServiceCategoryRepositoryImpl
      },
      {
         provide: WidgetBindingRepository,
         useClass: WidgetBindingRepositoryImpl
      },
      ChannelAccessService,
      Logger,
      PageCatalogService,
      PagePreviewTokenService,
      PortalAccessService,
      PortalCatalogService,
      PortalLayoutReleaseEnricher,
      PortalLayoutService,
      PortalRuntimeConfigService,
      ServiceCategoryFacade,
      ServiceMenuService,
      TabularFileService,
      WidgetReleaseService
   ],
   exports: [
      PortalAccessService,
      PortalActivityRepository,
      PortalCatalogService,
      PortalLayoutRepository,
      WidgetBindingRepository
   ]
})
export class PortalModule {}
