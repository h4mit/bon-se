import { Logger, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ObservabilityModule } from '../observability/observability.module';
import { PortalModule } from '../portal/portal.module';
import { ServiceRegistryModule } from '../service-registry/service-registry.module';
import { WidgetsModule } from '../widgets/widgets.module';
import { OperationsAdminController } from './controller/operations.admin.controller';
import { ServicesAdminController } from './controller/services.admin.controller';
import { WidgetDeploymentAdminController } from './controller/widget-deployment.admin.controller';
import { RegistryPreviewService } from './service/registry-preview.service';
import { ServicesAdminService } from './service/services-admin.service';
import { SharedModule } from '../shared/shared.module';

@Module({
   imports: [
      AuthModule,
      ObservabilityModule,
      PortalModule,
      ServiceRegistryModule,
      SharedModule,
      WidgetsModule
   ],
   controllers: [
      OperationsAdminController,
      ServicesAdminController,
      WidgetDeploymentAdminController
   ],
   providers: [Logger, RegistryPreviewService, ServicesAdminService]
})
export class AdministrationModule {}
