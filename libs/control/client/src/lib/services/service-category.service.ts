import type {
   ApiEnvelope,
   VisibleServiceCategory,
   LocalizedLabels,
   ServiceCategoryResponse
} from '../types/service-category.service.types';

import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, retry, timeout, timer } from 'rxjs';
import { CONTROL_CLIENT_RUNTIME } from '../tokens/control-client-runtime.token';
import { metabaseApiUrl } from '@metabase-workspace/meta/core';
import { KeyedRequestCache } from '../utils/keyed-request-cache';

function localizedLabel(item: LocalizedLabels, locale: string): string {
   return locale === 'en'
      ? item.labelEn || item.labelFa || item.key
      : item.labelFa || item.labelEn || item.key;
}

function byOrder(a: { order?: number }, b: { order?: number }): number {
   return (a.order ?? 100) - (b.order ?? 100);
}

@Injectable({ providedIn: 'root' })
export class ServiceCategoryService {
   private readonly http = inject(HttpClient);
   private readonly runtime = inject(CONTROL_CLIENT_RUNTIME);
   private readonly cache = new KeyedRequestCache<VisibleServiceCategory[]>();

   refresh(): void {
      this.cache.refresh();
   }

   listVisible(): Observable<VisibleServiceCategory[]> {
      const { tenantId, locale } = this.runtime.config();
      const channel = this.runtime.channel();
      // Per-viewer: the BFF filters these by the signed-in user's roles and
      // KYC level, so a login must never reuse the anonymous result.
      const key = `${locale}:${tenantId}:${channel}:${this.runtime.viewer?.() ?? ''}`;

      const path = metabaseApiUrl(`portal/${tenantId}/service-category`);
      return this.cache.get(
         key,
         () =>
            this.http
               .get<
                  | ServiceCategoryResponse[]
                  | ApiEnvelope<ServiceCategoryResponse[]>
               >(path, {
                  withCredentials: true,
                  headers: {
                     'x-channel': channel,
                     'x-accept-language': locale
                  }
               })
               .pipe(
                  timeout({ first: 10000 }),
                  retry({ count: 1, delay: () => timer(250) }),
                  map(res => ('data' in res ? res.data : res)),
                  map(categories =>
                     categories
                        .map(category => this.toVisible(category, locale))
                        .sort(byOrder)
                  )
               ),
         []
      );
   }

   private toVisible(
      category: ServiceCategoryResponse,
      locale: string
   ): VisibleServiceCategory {
      return {
         ...category,
         label: localizedLabel(category, locale),
         services: category.services
            .map(service => ({
               ...service,
               label: localizedLabel(service, locale),
               route: this.absoluteRoute(service.route)
            }))
            .sort(byOrder)
      };
   }

   private absoluteRoute(route: string): string {
      return route.startsWith('/') ? route : this.runtime.portalRoute(route);
   }
}
