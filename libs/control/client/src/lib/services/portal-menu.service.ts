import type {
   ApiEnvelope,
   PortalMenuItem
} from '../types/portal-menu.service.types';

import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, retry, timeout, timer } from 'rxjs';
import { CONTROL_CLIENT_RUNTIME } from '../tokens/control-client-runtime.token';
import { metabaseApiUrl } from '@metabase-workspace/meta/core';
import { KeyedRequestCache } from '../utils/keyed-request-cache';

@Injectable({ providedIn: 'root' })
export class PortalMenuService {
   private readonly http = inject(HttpClient);
   private readonly runtime = inject(CONTROL_CLIENT_RUNTIME);
   private readonly cache = new KeyedRequestCache<PortalMenuItem[]>();

   refresh(): void {
      this.cache.refresh();
   }

   listVisible(): Observable<PortalMenuItem[]> {
      const { tenantId, locale } = this.runtime.config();
      const channel = this.runtime.channel();
      // Per-viewer: the BFF filters these by the signed-in user's roles and
      // KYC level, so a login must never reuse the anonymous result.
      const key = `${locale}:${tenantId}:${channel}:${this.runtime.viewer?.() ?? ''}`;

      const path = metabaseApiUrl(`${locale}/${tenantId}/menus`);
      return this.cache.get(
         key,
         () =>
            this.http
               .get<PortalMenuItem[] | ApiEnvelope<PortalMenuItem[]>>(path, {
                  withCredentials: true,
                  headers: { 'x-metabase-channel': channel }
               })
               .pipe(
                  timeout({ first: 10000 }),
                  retry({ count: 1, delay: () => timer(250) }),
                  map(
                     res =>
                        (res as ApiEnvelope<PortalMenuItem[]>).data ??
                        (res as PortalMenuItem[])
                  ),
                  map(items =>
                     items.map(item => ({
                        ...item,
                        route: this.absoluteRoute(item.route)
                     }))
                  ),
                  map(items =>
                     [...items].sort(
                        (a, b) => (a.order ?? 100) - (b.order ?? 100)
                     )
                  )
               ),
         []
      );
   }

   private absoluteRoute(route: string): string {
      return route.startsWith('/') ? route : this.runtime.portalRoute(route);
   }
}
