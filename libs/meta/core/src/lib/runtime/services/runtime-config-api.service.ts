import {
   HttpClient,
   HttpContext,
   HttpErrorResponse
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import type { PortalDomainContext } from '@metabase-workspace/control/contracts';
import type {
   RuntimeConfig,
   RuntimeConfigEnvelope,
   PortalDomainContextEnvelope
} from '../types/runtime-config.types';
import { metabaseApiUrl } from '../../api/utils/metabase-api-url';
import { assertRuntimeConfig } from '../utils/assert-runtime-config';
import { SKIP_PORTAL_CONTEXT } from '../../api/tokens/skip-portal-context.token';
@Injectable({ providedIn: 'root' })
export class RuntimeConfigApiService {
   private readonly http = inject(HttpClient);

   /**
    * The deployment's runtime configuration. Missing or malformed, the app
    * stops here instead of running with values nobody configured.
    */
   async loadRuntimeConfig(): Promise<RuntimeConfig> {
      const config = await firstValueFrom(
         this.http
            .get<RuntimeConfig>('/config/runtime-config.json', {
               headers: { 'cache-control': 'no-cache' }
            })
            .pipe(timeout({ first: 3000 }))
      );
      assertRuntimeConfig(config);
      return config;
   }

   async resolveDomainContext(): Promise<PortalDomainContext | null> {
      try {
         const response = await firstValueFrom(
            this.http
               .get<PortalDomainContext | PortalDomainContextEnvelope>(
                  metabaseApiUrl('portal/domain-context'),
                  {
                     headers: { 'cache-control': 'no-cache' },
                     context: new HttpContext().set(SKIP_PORTAL_CONTEXT, true)
                  }
               )
               .pipe(timeout({ first: 3000 }))
         );
         if ('success' in response) {
            return response.success && response.data ? response.data : null;
         }
         return response;
      } catch (error) {
         if (error instanceof HttpErrorResponse && error.status === 404)
            return null;
         throw error;
      }
   }

   async loadPortalConfig(
      config: RuntimeConfig,
      context: Pick<RuntimeConfig, 'tenantId' | 'locale'>
   ): Promise<Partial<RuntimeConfig>> {
      if (config.loadPortalConfig === false) return {};

      const response = await firstValueFrom(
         this.http
            .get<RuntimeConfig | RuntimeConfigEnvelope>(
               metabaseApiUrl(`${context.locale}/${context.tenantId}/config`),
               {
                  headers: { 'cache-control': 'no-cache' }
               }
            )
            .pipe(timeout({ first: 3000 }))
      );
      if ('success' in response) {
         if (!response.success || !response.data)
            throw new Error('Portal runtime configuration is missing');
         return response.data;
      }
      return response;
   }
}
