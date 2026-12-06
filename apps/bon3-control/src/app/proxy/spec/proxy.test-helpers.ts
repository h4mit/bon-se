import type { Request } from 'express';
import type { Logger } from '@nestjs/common';
import type { AuthClaims } from '@bon3/control-contracts';
import type { PortalSessionRepository } from '../../auth/session/repository/portal-session.repository';
import type { PortalAccessService } from '../../portal/catalog/service/portal-access.service';
import type { ServiceRegistryRepository } from '../../service-registry/repository/service-registry.repository';
import type { PortalLayoutRepository } from '../../portal/pages/repository/portal-layout.repository';
import type { PortalSessionRefreshService } from '../../auth/session/service/portal-session-refresh.service';
import type { ServiceContractRepository } from '../../widgets/repository/service-contract.repository';
import type { S3ObjectClient } from '../../shared/object-storage/client/s3-object.client';
import { ProxyController } from '../controller/proxy.controller';
import { ProxyAccessService } from '../service/proxy-access.service';
import { ProxyRouteService } from '../service/proxy-route.service';
import { ProxyService } from '../service/proxy.service';
import { ProxyUpstreamService } from '../upstream/service/proxy-upstream.service';
import { ProxyUpstreamTelemetry } from '../upstream/service/proxy-upstream.telemetry';

export const microservice = {
   key: 'payments',
   url: 'https://payments.internal'
};

export type RequestWithUser = Request & { user?: AuthClaims };

export function controller(overrides?: {
   control?: Partial<ServiceRegistryRepository>;
   auth?: Partial<PortalSessionRepository>;
   portals?: Partial<PortalAccessService>;
   layouts?: Partial<PortalLayoutRepository>;
   contracts?: Partial<ServiceContractRepository>;
   logger?: Partial<Logger>;
   session?: Partial<PortalSessionRefreshService>;
   objects?: Pick<S3ObjectClient, 'download'>;
}): ProxyController {
   const control = {
      microservice: jest.fn().mockResolvedValue(microservice),
      ...overrides?.control
   } as unknown as ServiceRegistryRepository;
   const auth = {
      portalName: jest.fn().mockResolvedValue('bon3'),
      ...overrides?.auth
   } as unknown as PortalSessionRepository;
   const portals = {
      resolveDomain: jest
         .fn()
         .mockResolvedValue({ portalName: 'bon3', locale: 'fa' }),
      ...overrides?.portals
   } as unknown as PortalAccessService;
   const layouts = {
      hasAnyPublishedWidget: jest.fn().mockResolvedValue(true),
      canInvokeForKyc: jest.fn().mockResolvedValue(false),
      widgetProxyAccess: jest.fn().mockResolvedValue({
         assigned: true,
         allowed: true,
         anonymousAllowed: false,
         kycDenied: false
      }),
      actionBarProxyAccess: jest.fn().mockResolvedValue({
         assigned: false,
         allowed: false,
         anonymousAllowed: false,
         kycDenied: false
      }),
      ...overrides?.layouts
   } as unknown as PortalLayoutRepository;
   const contracts = {
      activePolicyForService: jest.fn().mockResolvedValue({
         widgetIds: ['transfer-widget'],
         methods: ['GET']
      }),
      ...overrides?.contracts
   } as unknown as ServiceContractRepository;
   const logger = {
      debug: jest.fn(),
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      ...overrides?.logger
   } as unknown as Logger;
   return new ProxyController(
      new ProxyService(
         new ProxyRouteService(control, contracts),
         new ProxyAccessService(auth, portals, layouts, logger),
         new ProxyUpstreamService(new ProxyUpstreamTelemetry(logger)),
         {
            refresh: jest.fn().mockResolvedValue(true),
            ...overrides?.session
         } as unknown as PortalSessionRefreshService,
         (overrides?.objects ?? { download: jest.fn() }) as S3ObjectClient
      )
   );
}

export function request(method = 'GET'): RequestWithUser {
   const value = {
      method,
      query: {},
      headers: {},
      cookies: { b3_session: 'session-1', b3_access: 'app-token' },
      user: { kycLevel: 'verified' },
      portalContext: { portalName: 'bon3', channel: 'web' }
   } as unknown as RequestWithUser;
   value.get = function (this: RequestWithUser, name: string) {
      const header = this.headers[name.toLowerCase()];
      return Array.isArray(header) ? header[0] : header;
   } as RequestWithUser['get'];
   return value;
}
