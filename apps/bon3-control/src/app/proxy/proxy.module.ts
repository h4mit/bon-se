import { Logger, Module } from '@nestjs/common';
import { ProxyController } from './controller/proxy.controller';
import { PortalModule } from '../portal/portal.module';
import { AuthModule } from '../auth/auth.module';
import { ServiceRegistryModule } from '../service-registry/service-registry.module';
import { WidgetsModule } from '../widgets/widgets.module';
import { SharedModule } from '../shared/shared.module';
import { ProxyAccessService } from './service/proxy-access.service';
import { ProxyRouteService } from './service/proxy-route.service';
import { ProxyService } from './service/proxy.service';
import { ProxyUpstreamService } from './upstream/service/proxy-upstream.service';
import { ProxyUpstreamTelemetry } from './upstream/service/proxy-upstream.telemetry';

@Module({
   imports: [
      AuthModule,
      PortalModule,
      ServiceRegistryModule,
      SharedModule,
      WidgetsModule
   ],
   controllers: [ProxyController],
   providers: [
      Logger,
      ProxyAccessService,
      ProxyRouteService,
      ProxyService,
      ProxyUpstreamService,
      ProxyUpstreamTelemetry
   ]
})
export class ProxyModule {}
