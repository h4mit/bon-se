import { REGISTRY_DEMO_SERVICES } from '@bon3/control-contracts';
import type { AdminService } from '@bon3/control-contracts';

export const registryDemoOrigin = 'http://127.0.0.1:4328';
export const registryDemoFields = new Map(
   Object.entries(REGISTRY_DEMO_SERVICES)
);

export function registryPreviewPath(service: AdminService): string | undefined {
   if (
      process.env['BON3_ENVIRONMENT'] === 'development' &&
      process.env['NODE_ENV'] !== 'production' &&
      service.url === registryDemoOrigin &&
      service.port === undefined &&
      service.microserviceKey === service.key &&
      registryDemoFields.has(service.key) &&
      service.methods.includes('GET')
   ) {
      return `/api/${service.key}/1/sample`;
   }
   return undefined;
}
