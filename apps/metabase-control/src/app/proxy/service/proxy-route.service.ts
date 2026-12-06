import {
   BadRequestException,
   HttpException,
   HttpStatus,
   Injectable
} from '@nestjs/common';
import { isReservedServiceKey } from '@metabase-workspace/control/contracts';
import { ServiceRegistryRepository } from '../../service-registry/repository/service-registry.repository';
import { ServiceContractRepository } from '../../widgets/repository/service-contract.repository';
import type { ProxyRequest, ServiceProxyTarget } from '../types/proxy.types';

@Injectable()
export class ProxyRouteService {
   constructor(
      private readonly registry: ServiceRegistryRepository,
      private readonly contracts: ServiceContractRepository
   ) {}

   async resolve(
      params: Record<string, string | undefined>
   ): Promise<ServiceProxyTarget> {
      const microserviceKey = this.safePathSegment(
         String(params.microserviceKey ?? ''),
         'service'
      );
      if (isReservedServiceKey(microserviceKey)) {
         throw new HttpException('proxy_not_found', HttpStatus.NOT_FOUND);
      }
      const version = this.safePathSegment(
         String(params.version ?? ''),
         'version'
      );
      const rawPath = params['path'] ?? params['0'] ?? params['*'] ?? '';
      const path = this.safeRelativePath(
         Array.isArray(rawPath)
            ? rawPath.join('/')
            : typeof rawPath === 'string'
              ? rawPath
              : String(rawPath)
      );
      const [service, policy] = await Promise.all([
         this.registry.microservice(microserviceKey),
         this.contracts.activePolicyForService(microserviceKey)
      ]);
      if (!service || !policy) {
         throw new HttpException('proxy_not_found', HttpStatus.NOT_FOUND);
      }
      return {
         microserviceKey,
         url: service.url,
         ...(service.port === undefined ? {} : { port: service.port }),
         path: [version, path].filter(Boolean).join('/'),
         allowedMethods: policy.methods,
         widgetIds: policy.widgetIds,
         refreshesSession: policy.refreshesSession
      };
   }

   assertRequestAllowed(route: ServiceProxyTarget, req: ProxyRequest): void {
      if (
         !route.allowedMethods
            .map(method => method.toUpperCase())
            .includes(req.method.toUpperCase())
      ) {
         throw new HttpException(
            'proxy_method_not_allowed',
            HttpStatus.METHOD_NOT_ALLOWED
         );
      }
      const entries = Object.entries(req.query);
      if (entries.length > 50) {
         throw new BadRequestException({
            code: 'proxy_query_params_too_many'
         });
      }
      for (const [key, rawValue] of entries) {
         const values = Array.isArray(rawValue) ? rawValue : [rawValue];
         if (
            key.length === 0 ||
            key.length > 128 ||
            values.some(
               value =>
                  (value !== undefined && typeof value !== 'string') ||
                  String(value ?? '').length > 2048
            )
         ) {
            throw new BadRequestException({ code: 'proxy_query_invalid' });
         }
      }
   }

   private safePathSegment(value: string, field: string): string {
      let decoded: string;
      try {
         decoded = decodeURIComponent(value);
      } catch {
         throw new BadRequestException({ code: `proxy_${field}_invalid` });
      }
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(decoded)) {
         throw new BadRequestException({ code: `proxy_${field}_invalid` });
      }
      return decoded;
   }

   private safeRelativePath(value: string): string {
      if (!value) return '';
      const segments = value.split('/').filter(Boolean);
      if (segments.length > 32) {
         throw new BadRequestException({ code: 'proxy_path_invalid' });
      }
      return segments
         .map(segment => this.safePathSegment(segment, 'path'))
         .join('/');
   }
}
