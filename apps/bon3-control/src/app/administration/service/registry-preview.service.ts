import {
   BadGatewayException,
   ConflictException,
   GatewayTimeoutException,
   Injectable,
   NotFoundException
} from '@nestjs/common';
import type { AdminServicePreview } from '@bon3/control-contracts';
import { readResponseBody } from '../../proxy/upstream/helper/proxy-upstream.response';
import { registryDemoFields } from '../helper/registry-preview-path';
import { ServicesAdminService } from './services-admin.service';

@Injectable()
export class RegistryPreviewService {
   constructor(private readonly services: ServicesAdminService) {}

   async run(key: string): Promise<AdminServicePreview> {
      const service = await this.services.get(key);
      const field = registryDemoFields.get(key);
      if (!field || !service.previewPath)
         throw new NotFoundException('registry_preview_unavailable');
      if (service.status !== 'active')
         throw new ConflictException('registry_preview_inactive');

      const started = performance.now();
      const signal = AbortSignal.timeout(3000);
      try {
         const response = await fetch(service.url + service.previewPath, {
            method: 'GET',
            headers: { accept: 'application/json' },
            credentials: 'omit',
            redirect: 'error',
            signal
         });
         if (
            response.status !== 200 ||
            !response.headers
               .get('content-type')
               ?.startsWith('application/json')
         ) {
            await response.body?.cancel();
            throw new BadGatewayException();
         }
         const body = await readResponseBody(response, 65536);
         const data: unknown = JSON.parse(body.toString('utf8'));
         if (
            !data ||
            typeof data !== 'object' ||
            !Object.hasOwn(data, field) ||
            !Array.isArray((data as Record<string, unknown>)[field])
         ) {
            throw new BadGatewayException();
         }
         return {
            status: response.status,
            elapsedMs: Math.round(performance.now() - started),
            data: data as Record<string, unknown>
         };
      } catch {
         if (signal.aborted)
            throw new GatewayTimeoutException('registry_preview_timeout');
         throw new BadGatewayException('registry_preview_failed');
      }
   }
}
