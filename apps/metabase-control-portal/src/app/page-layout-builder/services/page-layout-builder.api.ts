import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, map, type Observable } from 'rxjs';
import { csrfWriteOptions } from '@metabase-workspace/control/client';
import {
   PageLayout,
   PageCatalogItem,
   PortalCatalogItem,
   WidgetRelease
} from '../types/page-layout-builder.types';
import { ADMIN_CONTROL_API_BASE } from '@metabase-workspace/control/client';
import type { PortalPermissionCatalog } from '@metabase-workspace/control/contracts';

@Injectable({ providedIn: 'root' })
export class PageLayoutBuilderApi {
   private readonly http = inject(HttpClient);
   private readonly base = inject(ADMIN_CONTROL_API_BASE);

   layout(portalName: string, pageName: string): Observable<PageLayout> {
      return this.http
         .get<{ data?: PageLayout } | PageLayout>(
            this.path(portalName, pageName),
            { withCredentials: true }
         )
         .pipe(
            map(response => {
               if ('layout' in response) return response;
               if (!response.data)
                  throw new Error('Layout response has no data.');
               return response.data;
            })
         );
   }

   save(
      portalName: string,
      pageName: string,
      schema: PageLayout
   ): Promise<unknown> {
      return firstValueFrom(
         this.http.put(
            this.path(portalName, pageName),
            schema,
            csrfWriteOptions()
         )
      );
   }

   publish(portalName: string, pageName: string): Promise<unknown> {
      return firstValueFrom(
         this.http.post(
            `${this.path(portalName, pageName)}/publish`,
            {},
            csrfWriteOptions()
         )
      );
   }

   async uploadIcon(
      portalName: string,
      pageName: string,
      file: File
   ): Promise<{ key: string; url: string }> {
      const formData = new FormData();
      formData.set('icon', file);

      const response = await firstValueFrom(
         this.http.post<
            | { data?: { key: string; url: string } }
            | { key: string; url: string }
         >(
            `${this.path(portalName, pageName)}/icon`,
            formData,
            csrfWriteOptions()
         )
      );

      if ('url' in response) return response;
      if (!response.data) throw new Error('Upload response has no data.');
      return response.data;
   }

   async uploadBackground(
      portalName: string,
      pageName: string,
      file: File
   ): Promise<{ key: string; url: string }> {
      const formData = new FormData();
      formData.set('background', file);

      const response = await firstValueFrom(
         this.http.post<
            | { data?: { key: string; url: string } }
            | { key: string; url: string }
         >(
            `${this.path(portalName, pageName)}/background`,
            formData,
            csrfWriteOptions()
         )
      );

      if ('url' in response) return response;
      if (!response.data) throw new Error('Upload response has no data.');
      return response.data;
   }

   async portals(): Promise<PortalCatalogItem[]> {
      const response = await firstValueFrom(
         this.http.get<{ data?: PortalCatalogItem[] } | PortalCatalogItem[]>(
            `${this.base}/portal-catalog`,
            { withCredentials: true }
         )
      );
      return Array.isArray(response) ? response : (response.data ?? []);
   }

   async widgets(): Promise<WidgetRelease[]> {
      const response = await firstValueFrom(
         this.http.get<{ data?: WidgetRelease[] } | WidgetRelease[]>(
            `${this.base}/widget-release`,
            { withCredentials: true }
         )
      );
      const items = Array.isArray(response) ? response : (response.data ?? []);
      return items.filter(item => item.status === 'active');
   }

   pages(portalName: string): Observable<PageCatalogItem[]> {
      return this.http
         .get<{ data?: PageCatalogItem[] } | PageCatalogItem[]>(
            `${this.base}/page-layout/portal/${encodeURIComponent(portalName)}/pages`,
            { withCredentials: true }
         )
         .pipe(
            map(response =>
               Array.isArray(response) ? response : (response.data ?? [])
            )
         );
   }

   /** The portal's Metapod page/widget permission keys. */
   permissionCatalog(portalName: string): Observable<PortalPermissionCatalog> {
      return this.http
         .get<{ data?: PortalPermissionCatalog } | PortalPermissionCatalog>(
            `${this.base}/portal-catalog/${encodeURIComponent(portalName)}/permissions`,
            { withCredentials: true }
         )
         .pipe(
            map(response => {
               const catalog = 'page' in response ? response : response.data;
               if (!catalog) throw new Error('Permission catalog has no data.');
               return catalog;
            })
         );
   }

   private path(portalName: string, pageName: string): string {
      return `${this.base}/page-layout/${encodeURIComponent(portalName)}/${encodeURIComponent(pageName)}`;
   }
}
